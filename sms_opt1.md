# TASK: Implement Firebase Indian Mobile OTP Authentication with reCAPTCHA

You are working on my existing NGO–Volunteer Platform repository.

I have created and configured a Firebase project and registered its web application. Now I want you to implement actual Firebase Phone Authentication using SMS OTP.

IMPORTANT: Work directly on my existing repository. Do not create a new application or replace existing functionality.

## 1. ACTUAL FIREBASE PROJECT CONFIGURATION

Use these exact details:

Project display name: coderush
Project ID: coderush-2ae2e

```javascript
const firebaseConfig = {
  apiKey: "your-google-maps-api-key",
  authDomain: "coderush-2ae2e.firebaseapp.com",
  projectId: "coderush-2ae2e",
  storageBucket: "coderush-2ae2e.firebasestorage.app",
  messagingSenderId: "162534586090",
  appId: "1:162534586090:web:801629e1de320d19580993",
  measurementId: "G-ZF8V7K6YCK"
};
```

Do not substitute another Firebase project or use placeholder configuration.

## 2. INSPECT THE EXISTING REPOSITORY

Before implementation:

- Identify the frontend framework and backend architecture.
- Inspect the existing package.json and dependencies.
- Check whether Firebase is already installed.
- Check for existing Firebase configuration or authentication code.
- Reuse the existing architecture and naming conventions.
- Avoid duplicate Firebase initialization.
- Do not clone FirebaseUI Web.
- Do not modify unrelated modules.

## 3. FIREBASE INITIALIZATION

Use the modular Firebase JavaScript SDK.

Implement:

- initializeApp(firebaseConfig)
- getApps() and getApp() to prevent duplicate initialization.
- getAuth(app) to obtain the Firebase Auth instance.
- Set auth.languageCode = "en".

Use the existing Firebase configuration file if one already exists. Do not create multiple Auth instances unnecessarily.

Do not mix modular SDK syntax with the old compatibility syntax such as firebase.auth().

## 4. IMPLEMENT RECAPTCHA

Use the official Firebase SDK:

```javascript
import {
  RecaptchaVerifier,
  signInWithPhoneNumber
} from "firebase/auth";
```

Implement a visible reCAPTCHA widget initially.

Requirements:

- Add a valid reCAPTCHA container to the existing login interface.
- Create RecaptchaVerifier using the correct constructor for the installed Firebase SDK version.
- Render the widget when appropriate.
- Handle successful verification.
- Handle expiration and reinitialization.
- Prevent multiple verifier instances.
- Reset the verifier appropriately after failed SMS requests.
- Do not disable app verification for real phone numbers.
- Do not manually create a separate Google reCAPTCHA key.

## 5. IMPLEMENT INDIAN PHONE NUMBER SMS OTP

Implement the complete flow:

1. User enters their Indian mobile number.
2. Validate the number.
3. Convert it to E.164 format, for example +919876543210.
4. Display the reCAPTCHA widget.
5. User completes reCAPTCHA.
6. Call signInWithPhoneNumber(auth, phoneNumber, recaptchaVerifier).
7. Display the OTP input only after Firebase confirms the SMS request succeeded.
8. Verify the OTP using confirmationResult.confirm(code).
9. Display successful verification only after Firebase confirms it.

Include:

- Loading indicators.
- Invalid phone number errors.
- Incorrect OTP errors.
- Expired OTP handling.
- SMS quota and billing errors.
- Resend OTP with cooldown.
- Prevention of repeated requests.

Never show a fake OTP-sent success message.

## 6. LOCALHOST TESTING

Our project is currently running on localhost.

Implement support for Firebase fictional test phone numbers so that we can test the authentication flow locally without sending paid SMS.

Do not hardcode test numbers or test codes into production code.

IMPORTANT: Firebase documentation states localhost is not supported as a hosted domain for real phone authentication. Do not claim that real SMS will work on localhost.

Prepare the application for a public HTTPS deployment so that we can test actual SMS on our Indian mobile number after adding the deployed domain to Firebase Authorized Domains.

Do not deploy anything without my approval.

## 7. BACKEND SECURITY

After successful OTP verification:

- Obtain the Firebase ID token.
- Send it to our existing Node.js backend.
- Verify it using Firebase Admin SDK if the project already has backend authentication configured.
- If Firebase Admin is not configured, explain what needs to be added.
- Derive user UID and verified phone number from the server-verified token.
- Never trust a frontend field such as phoneVerified: true.

Do not expose Firebase Admin private keys or service-account credentials in frontend code.

## 8. TESTING AND DELIVERABLES

Actually implement the code.

After implementation:

1. List all files created or modified.
2. Explain where Firebase configuration is stored.
3. Explain how reCAPTCHA is initialized.
4. Explain how SMS OTP is requested and verified.
5. Run the available build and tests.
6. Show me how to test using a fictional Firebase test number on localhost.
7. Explain exactly what is needed to deploy to a public HTTPS domain for real SMS testing.
8. Identify any remaining Firebase Console configuration.

Do not claim that real SMS has been tested unless an actual SMS request has succeeded.

Do not change unrelated project functionality.
