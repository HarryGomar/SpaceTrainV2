import {accountClient} from './account-client.mjs';
import {createAccountDatabase} from './account-database.mjs';
import {createDeviceAccountSaves} from './account-storage.mjs';
import {startUploads} from './account-sync.mjs';

const settings=__ART_ATLAS_PUBLIC_CONFIG__;
if (settings) {
  const client=accountClient(settings);
  const notice=document.createElement('a');
  notice.href='./account.html';
  notice.style.cssText='position:fixed;right:12px;bottom:10px;z-index:99;max-width:80vw;padding:9px 13px;background:#fffaf5;color:#714c39;box-shadow:0 1px 8px #45352226;font:13px/1.35 system-ui;border-radius:5px';
  notice.setAttribute('role','status');
  startUploads({client, database:createAccountDatabase(client), device:createDeviceAccountSaves(),
    onStatus(owner,states) {
      const values=[...states.values()];
      const message=values.includes('conflict')?'Copies differ · Review account saves':
        values.includes('paused')?'Upload paused · Manage copies':
        values.includes('retry')?'Saved here · Retrying account upload':'';
      if (!owner || !message) return notice.remove();
      notice.textContent=message;
      if(!notice.isConnected)document.body.append(notice);
    }
  });
}
