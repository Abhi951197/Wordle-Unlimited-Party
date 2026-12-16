import { SeoInfoPage } from '@/components/SeoInfoPage';

export default function PrivacyPage() {
  return (
    <SeoInfoPage
      path="/privacy"
      title="Privacy Policy - Wordle Unlimited Party"
      eyebrow="Privacy"
      description="How the game uses gameplay data, room information, analytics, and local storage."
      sections={[
        { title: "Information we use", body: "The app uses basic gameplay information such as guesses, room codes, player names, selected emoji, difficulty, and statistics to run the game." },
        { title: "Local storage", body: "Recent rooms, settings, and statistics may be stored on your device so the app can remember your preferences." },
        { title: "Analytics and hosting", body: "The website may use Vercel Analytics and hosting logs to understand visits, performance, and errors. These tools help improve the app." },
        { title: "Microphone access", body: "Voice is not currently available on the live game. Where voice is offered, it uses LiveKit and the app requests microphone access only when you choose to join voice." },
      ]}
    />
  );
}
