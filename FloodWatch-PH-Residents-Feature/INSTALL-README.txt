FLOODWATCH PH - RESIDENTS MANAGEMENT FEATURE

This patch adds:
1. A clickable Registered residents stat on the admin dashboard.
2. A Registered Residents list showing name, email, and phone.
3. A Resident Details screen showing contact details and that resident's submitted reports.
4. Admin-only backend endpoints for listing residents and retrieving one resident with their reports.

INSTALLATION
1. Stop the backend server and Expo Metro bundler.
2. BACK UP your current project folder first.
3. Extract this ZIP into the ROOT of your FloodWatch-PH project folder (the folder that contains server.js and the mobile folder).
4. Allow the files to merge and replace existing files when prompted.
   - server.js
   - mobile/App.js
   - mobile/src/...
5. Confirm mobile/src/config.js has the correct computer IPv4 address and port 3000 for API_URL.
6. Start the backend from the project root in Terminal 1:
      npm start
7. Start Expo from the mobile folder in Terminal 2:
      cd mobile
      npx expo start -c
8. Open the app and log in using the admin account.
9. On the Admin Dashboard, tap Registered residents.

NOTES
- Only admin accounts can access the new resident endpoints.
- Password hashes and passwords are never returned by the resident endpoints.
- The original users and reports are not deleted or modified.
- Phone numbers that were not provided during registration display as "Not provided".
- This patch includes the React Native source files from the supplied mobile-src archive. Keep your existing mobile/package.json and node_modules; this patch does not replace them.
