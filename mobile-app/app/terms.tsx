import { SeoInfoPage } from '@/components/SeoInfoPage';

export default function TermsPage() {
  return (
    <SeoInfoPage
      path="/terms"
      title="Terms of Use - Wordle Unlimited Party"
      eyebrow="Terms"
      description="The terms for playing solo or with friends, using party rooms, and playing fairly."
      sections={[
        { title: "Use of the app", body: "Wordle Unlimited Party is provided as an online word game for entertainment and learning. You may play solo or with friends in party rooms." },
        { title: "Player conduct", body: "Use respectful names and messages in party rooms and, if voice is available, respectful communication there too. Do not abuse rooms, spam, or disrupt other players." },
        { title: "Availability", body: "The app may change, go offline, or reset in-memory rooms during maintenance, deployments, or hosting interruptions." },
        { title: "No warranty", body: "The game is provided as-is. Statistics, rooms, and voice sessions, where available, are best-effort features and may not always be available." },
      ]}
    />
  );
}
