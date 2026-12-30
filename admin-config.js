// Optional Cloud Functions for email invitations, goals, reports and pins.
// Membership and moderation use Firestore directly with the bundled rules.
export const adminConfig = Object.freeze({
    enabled: false,
    region: 'us-central1',
    recaptchaSiteKey: '',
    // Local emulators require an explicit loopback page; never use production credentials there.
    emulator: false
});
