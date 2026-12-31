# Roblox Crew Chat

A compact, static group chat for a Roblox friend group. It uses only:

- GitHub Pages for the static website.
- Firebase Authentication (Email/Password) for accounts.
- Cloud Firestore for the live room data.

No Node server, Render, Supabase, or other hosting service is required.

## Features

- Username + password sign-in (Firebase uses a generated internal email address; friends do not need to enter a real email).
- Registration requires the group's invite code.
- One shared room with live Firestore `onSnapshot` updates.
- Enter sends; Shift+Enter inserts a line break.
- A Firestore transaction keeps the latest 50 messages in the room document.
- Compact dark UI for a small browser window.

## 1. Create a separate Firebase project

Do not reuse the Firebase project or rules from the Blox Fruits shop website. Keep the chat database separate.

1. Open https://console.firebase.google.com/ and create a new project, e.g. `roblox-crew-chat`.
2. In Project settings, add a Web app.
3. Copy its Firebase web configuration into `firebase-config.js`.
4. In Build → Authentication → Sign-in method, enable **Email/Password**.
5. In Build → Firestore Database, create a database.
6. Open Firestore → Rules, replace the rules with the contents of `firestore.rules`, then Publish. Use the current ZIP version: its rules avoid unsupported list-slice syntax and validate that the previous messages are preserved (or shifted by one when the list is full).
7. In Firestore → Data, create collection `settings`, document ID `group`, with one field:
   - `mã nhóm (không sử dụng trong phiên bản này)` (string): a private group code of at least 6 characters.

The rules intentionally deny direct reads of `(không cần tạo settings/group)`; they compare the submitted invite code during profile creation.

## 2. Configure the web app

Edit `firebase-config.js` and replace each placeholder with the values from Firebase Project settings → Your apps → Web app → SDK setup and configuration.

The Firebase web config is public client configuration. Do not put a service-account JSON, private key, or admin credential in this file.

## 3. Publish on GitHub Pages

1. Create a GitHub repository named `roblox-mini-chat`.
2. For GitHub Free, make the repository **Public** to use Pages.
3. Upload the contents of this folder to the repository root. `index.html` must be at the root.
4. Open repository Settings → Pages.
5. Under Build and deployment, select **Deploy from a branch**.
6. Select branch `main` and folder `/(root)`, then Save.
7. Wait for the Pages deployment to complete. The site URL will look like `https://YOUR-USERNAME.github.io/roblox-mini-chat/`.
8. In Firebase Console → Authentication → Settings → Authorized domains, add `YOUR-USERNAME.github.io`.

## 4. Invite the group

Send friends the GitHub Pages URL and the group invite code. Each friend chooses **Tạo tài khoản**, enters a unique username, the invite code, and a password with at least 8 characters. Later they use **Đăng nhập** with the same username and password.

The username is converted internally to `<username>@robloxcrew-chat.com` for Firebase Authentication. This is an internal sign-in identifier, not a mailbox; users do not need to own or check that email address.

## 5. Test

- Open the URL in two different browsers or devices.
- Create two accounts with the invite code.
- Send a message from one; it should appear on the other without reloading.
- Send more than 50 messages; the room document and interface should contain only the latest 50.

## Notes

- GitHub Pages hosts only the frontend. Firebase provides identity and live data.
- The chat uses a single Firestore room document with a bounded array to cap storage to 50 messages. Firestore rules require each update to append exactly one message, preserve the previous messages in order, and drop only the oldest message when the array is full.
- Firebase Spark (no-cost) quotas apply. Monitor Firebase usage in the console; Google may require a billing account for some services/features, but this project does not require Cloud Functions or paid hosting.
- The Firebase SDK is loaded from Google's `gstatic` CDN. An Internet connection is required.


## Phiên bản không cần mã nhóm

Phiên bản này cho phép bất kỳ ai có đường link và tạo tài khoản đều tham gia phòng chat. Không cần tạo document `settings/group` hoặc nhập mã mời. Nếu muốn chỉ bạn bè được vào, cần giới hạn đăng ký hoặc thêm cơ chế duyệt thành viên.


## Popup window note

The compact popup is designed as an opaque dark panel. A normal website opened with `window.open()` cannot make its Chrome window transparent to reveal other browser tabs or desktop applications behind it. True desktop-level transparency requires a desktop wrapper such as Electron or Tauri, which is intentionally not included in this GitHub Pages build.
