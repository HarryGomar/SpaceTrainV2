import {accountClient} from './account-client.mjs';
import {startUploads} from './account-sync.mjs';
import {accountSaveSummary, accountSaveTypes, createDeviceAccountSaves} from './account-storage.mjs';
import {createAccountDatabase} from './account-database.mjs';

const signIn = document.querySelector('#sign-in');
const signOut = document.querySelector('#sign-out');
const signedIn = document.querySelector('#signed-in');
const status = document.querySelector('#account-status');
const identity = document.querySelector('#identity');
const saves = document.querySelector('#saves');
const template = document.querySelector('#save-row');
const showStatus = text => { status.textContent = text; };

const settings = __ART_ATLAS_PUBLIC_CONFIG__;
if (settings) {
  start(settings);
} else {
  showStatus('Account saves are unavailable right now.');
}

function start({url, publishableKey}) {
  const accountUrl = new URL('./account.html', location.href);
  const callback = new URL(location.href);
  const fragment = new URLSearchParams(callback.hash.slice(1));
  const returnedFromSignIn = ['code', 'error', 'error_code'].some(key => callback.searchParams.has(key) || fragment.has(key));
  const client = accountClient({url,publishableKey},true);
  const database = createAccountDatabase(client);
  const device = createDeviceAccountSaves();
  let user = null;
  let generation = 0;
  let busy = false;
  let uploads = new Map();
  const sync=startUploads({client,database,device,
    onStatus(id,states) {
      uploads=states;
      if (!busy && id && id===user?.id && [...states.values()].includes('waiting')) showStatus('Checking for changes…');
    },
    onSettled(id,states) {
      if (busy || user?.id!==id) return;
      const values=[...states.values()];
      showStatus(values.includes('conflict')?'Copies differ. Restore the account copy or update it from this device.':
        values.includes('retry')?'Some changes are still on this device. Retrying automatically.':
        values.includes('paused')?'Some uploads are paused. Choose a copy to resume.':
        values.includes('saved')?'Changes saved to your account.':'Automatic uploads are on.');
      void renderSaves(user);
    }
  });

  async function renderSaves(owner) {
    const view = ++generation;
    const results = await Promise.allSettled([
      database.list(owner.id),
      Promise.all(accountSaveTypes.map(async type => {
        const [local, previous] = await Promise.allSettled([device.capture(type.id), device.recovery(owner.id, type.id)]);
        return {type, local, previous};
      }))
    ]);
    if (view !== generation || user?.id !== owner.id) return;
    saves.replaceChildren();
    const [cloud, local] = results;
    if (cloud.status === 'rejected') {
      showStatus('Your account saves could not be loaded. Reload to try again.');
      return;
    }
    const remoteByKind = new Map(cloud.value.map(row => [row.kind, row]));
    for (const {type, local:deviceSave, previous} of local.value) {
      const row = template.content.firstElementChild.cloneNode(true);
      const accountSave = remoteByKind.get(type.id);
      const localCopy = deviceSave.status === 'fulfilled' ? deviceSave.value : null;
      const prior = previous.status === 'fulfilled' ? previous.value : null;
      row.querySelector('h2').textContent = type.label;
      row.querySelector('[data-device]').textContent = deviceSave.status === 'fulfilled'
        ? 'On this device · ' + accountSaveSummary(localCopy)
        : 'The copy on this device could not be read.';
      row.querySelector('[data-account]').textContent = accountSave
        ? 'Uploaded · ' + new Date(accountSave.updated_at).toLocaleString()
        : 'No uploaded copy';
      const saveButton = row.querySelector('[data-save]');
      const state=uploads.get(type.id);
      if (state==='conflict' || state==='paused') row.querySelector('[data-account]').textContent += ' · Automatic upload paused';
      saveButton.disabled = !localCopy || state==='waiting' || state==='saved';
      saveButton.textContent = state==='saved'?'Up to date':accountSave ? 'Update copy' : 'Upload copy';
      saveButton.setAttribute('aria-label', saveButton.textContent+' · '+type.label.toLowerCase());
      saveButton.addEventListener('click', () => {
        if (accountSave && !window.confirm('Replace the account copy of '+type.label.toLowerCase()+' with this device’s copy?')) return;
        void operate(owner, type.id, async () => {
          const fresh = await device.capture(type.id);
          if (!fresh) throw Error('There is nothing to save from this device.');
          const row=await database.save(owner.id,type.id,fresh,accountSave?.revision??null,accountSave?.updated_at,()=>user?.id===owner.id);
          await sync.bind(owner.id,type.id,row,fresh);
          uploads.set(type.id,'saved');
          return type.label + ' uploaded to your account.';
        });
      });
      const restore = row.querySelector('[data-restore]');
      restore.hidden = !accountSave;
      restore.setAttribute('aria-label', 'Restore here · ' + type.label);
      restore.addEventListener('click', () => operate(owner, type.id, async () => {
        const snapshot = await database.open(owner.id, type.id, accountSave.revision);
        if (user?.id !== owner.id) throw Error('This account signed out before the save could be restored.');
        const result = await device.restore(owner.id, type.id, snapshot);
        await sync.bind(owner.id,type.id,accountSave,snapshot);
        uploads.set(type.id,'saved');
        return result.previous ? 'Restored to this device. Find your previous copy under Manage copies.' : 'Restored to this device.';
      }));
      const options = row.querySelector('.account-options');
      options.hidden = !prior && !accountSave;
      options.querySelector('summary').setAttribute('aria-label', 'Manage copies of ' + type.label.toLowerCase());
      const recover = row.querySelector('[data-recover]');
      recover.hidden = !prior;
      recover.addEventListener('click', () => operate(owner, type.id, async () => {
        const snapshot = await device.recovery(owner.id, type.id);
        if (!snapshot) throw Error('The previous device copy is unavailable.');
        if (user?.id !== owner.id) throw Error('This account signed out before the save could be restored.');
        await device.restore(owner.id, type.id, snapshot);
        sync.pause(owner.id,type.id);
        uploads.set(type.id,'paused');
        return 'Previous device copy restored. Upload it to resume automatic saves.';
      }));
      const remove = row.querySelector('[data-remove]');
      remove.hidden = !accountSave;
      remove.addEventListener('click', () => {
        if (window.confirm('Delete the uploaded copy of ' + type.label.toLowerCase() + '?')) {
          void operate(owner, type.id, async () => {
            await database.remove(owner.id, type.id, accountSave.revision,accountSave.updated_at);
            sync.pause(owner.id,type.id);
            uploads.set(type.id,'paused');
            return 'Uploaded copy deleted.';
          });
        }
      });
      saves.append(row);
    }
  }

  async function operate(owner, kind, action) {
    if (busy || user?.id !== owner.id) return;
    busy = true;
    signOut.disabled = true;
    signedIn.setAttribute('aria-busy', 'true');
    for (const button of saves.querySelectorAll('button')) button.disabled = true;
    showStatus('Working…');
    try {
      const message = await sync.run(kind,()=>{
        if (user?.id!==owner.id) throw Error('The account changed.');
        return action();
      });
      if (user?.id === owner.id) showStatus(message);
    } catch (error) {
      if (user?.id === owner.id) showStatus(error?.message || 'The change could not be saved.');
    } finally {
      busy = false;
      signOut.disabled = false;
      signedIn.removeAttribute('aria-busy');
      if (user?.id === owner.id) await renderSaves(owner);
    }
  }

  function showUser(session) {
    const currentUser = session?.user || null;
    if (currentUser?.id === user?.id && signedIn.hidden === !currentUser && signIn.hidden === !!currentUser) return;
    user = currentUser;
    generation++;
    saves.replaceChildren();
    identity.textContent = user?.email || '';
    signOut.hidden = !user;
    signedIn.hidden = !user;
    signIn.hidden = !!user;
    showStatus('');
    if (user) void renderSaves(user);
  }

  client.auth.onAuthStateChange((event, session) => {
    if (!['INITIAL_SESSION', 'SIGNED_IN', 'SIGNED_OUT'].includes(event)) return;
    // Keep account queries outside the auth lock.
    setTimeout(() => {
      showUser(session);
      if (event === 'INITIAL_SESSION' && returnedFromSignIn) {
        history.replaceState(history.state, '', accountUrl);
        if (!session) showStatus('Google sign-in did not finish. Try again.');
      }
    }, 0);
  });

  signIn.addEventListener('click', async () => {
    signIn.disabled = true;
    showStatus('Opening Google…');
    try {
      const {error} = await client.auth.signInWithOAuth({provider:'google', options:{redirectTo:accountUrl.href}});
      if (error) throw error;
    } catch {
      showStatus('Google sign-in could not start. Try again.');
    } finally {
      signIn.disabled = false;
    }
  });

  signOut.addEventListener('click', async () => {
    const {error} = await client.auth.signOut({scope:'local'});
    if (error) showStatus('You could not be signed out. Try again.');
  });
}
