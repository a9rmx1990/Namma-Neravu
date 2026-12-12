I have successfully created and registered my Firebase Web App and obtained its Firebase Web Configuration from the Firebase Console.

Here is my Firebase configuration:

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

I want you to integrate this configuration into my existing NGO–Volunteer Platform.

IMPORTANT: First inspect my existing repository and architecture. Do not create a new project or replace existing features.

IMPLEMENT THE FOLLOWING:

1. Firebase initialization
- Install the Firebase JavaScript SDK if it is not already installed.
- Initialize Firebase using the configuration above.
- Export and reuse the Firebase Auth instance.
- Avoid duplicate Firebase initialization.

2. Phone authentication and reCAPTCHA
- Use Firebase's official RecaptchaVerifier from firebase/auth.
- Implement a visible reCAPTCHA widget for initial testing.
- Handle reCAPTCHA expiration, reset and errors.
- Do not manually create a separate Google reCAPTCHA key.
- Do not disable app verification for real phone numbers.

3. SMS OTP
- Accept Indian mobile numbers with +91.
- Use signInWithPhoneNumber() to request the SMS.
- Display an OTP input after Firebase confirms the SMS request.
- Verify the OTP using confirmationResult.confirm().
- Handle invalid OTP, expired OTP, SMS quota and resend errors.

4. Backend security
- Obtain the Firebase ID token after successful authentication.
- Send the token to my existing Node.js backend.
- Verify it using Firebase Admin SDK.
- Never trust a frontend phoneVerified flag.

5. Local development
- Our application is currently running on localhost.
- Keep the application working locally.
- Do not deploy to Vercel or Firebase Hosting.

6. Testing
- First test using Firebase fictional phone numbers and test codes.
- Then guide me through testing with an actual Indian mobile number.

DELIVERABLES:
- Actually implement the changes in my existing repository.
- List every file modified.
- Run the available build and tests.
- Explain how to start the application and test OTP.
- Report any Firebase Console configuration still missing.

Do not merely provide sample code or an explanation. Implement the feature in the existing project.
