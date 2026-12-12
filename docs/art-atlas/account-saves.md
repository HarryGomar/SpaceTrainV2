# Art Atlas account saves

The account page uses Google sign-in through Supabase and stores one versioned document per owner and save type. Galleries include room positions and wall placements. Saved paintings retain their original collection record. Quiz progress includes the recorded question definitions, answers, artwork information and earlier runs. Capturing a quiz resolves local archive references before saving.

Art Atlas saves on the device as people use it. Signing in enables automatic uploads. Each successful device write signals the account client. It coalesces edits for 1.8 seconds, reads the committed data and checks a SHA-256 fingerprint to skip unchanged snapshots. A reload, restored browser page or return online reconciles pending changes. Failed attempts back off up to two minutes. Leaving a tab can interrupt an upload.

A first upload only creates a missing row or links an identical snapshot. A different copy requires an explicit Update copy or Restore here. The link records owner, revision, server timestamp and fingerprint for each type. Switching accounts, recovering an earlier copy or deleting an uploaded copy pauses that link. A missing device record never requests a cloud deletion. Removing the last saved painting or gallery can update an already linked collection to empty.

The quiz uses a gzip-compressed JSON payload inside the existing account envelope when the browser supports it. This preserves historical question ordering across JSONB storage. Earlier uncompressed uploads remain readable. Use Vite with the public account settings for account testing. The standalone preview server skips the account bundle. Restoring a copy keeps the previous device copy under Manage copies. The database enforces account ownership for reads and writes. Revisions prevent a stale page from overwriting a newer cloud copy.

## Local verification

Use the repository's Docker Desktop preflight before starting the local Supabase stack. The app reads ART_ATLAS_SUPABASE_URL and ART_ATLAS_SUPABASE_PUBLISHABLE_KEY at build time. A local anonymous key is supported for loopback development. Build the app and open /art-atlas/account.html through Vite on port 5173 or its preview on port 56439.

Run the account-saves and active-study-storage checks. For a database integration check, use two synthetic accounts. Verify that one account can round-trip each kind of save and that the other account cannot read, insert, update or delete the first account's rows. Confirm that a write with a stale revision leaves the current save intact.

## Hosted settings

Use the hosted project URL and public publishable key in the site's build settings. Add https://harrygomar.com/art-atlas/account.html as an allowed Supabase redirect. Register a Google web client with the Supabase callback URL and configure the Google provider in Supabase. Keep the Google client secret in the provider settings. Use the standard OpenID, email and profile scopes. [Google sign-in setup](https://supabase.com/docs/guides/auth/social-sign-in/auth-google) · [Redirect URLs](https://supabase.com/docs/guides/auth/redirect-urls)
