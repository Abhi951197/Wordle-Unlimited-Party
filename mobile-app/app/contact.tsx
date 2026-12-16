import { SeoInfoPage } from '@/components/SeoInfoPage';

export default function ContactPage() {
  return (
    <SeoInfoPage
      path="/contact"
      title="Contact - Wordle Unlimited Party"
      eyebrow="Feedback"
      description="A guide to reporting a bug or sharing an idea about Wordle Unlimited Party."
      sections={[
        { title: "What should be better?", body: "Tell the person who shared the game with you what felt confusing or what you expected to happen. A specific example is more useful than a general rating." },
        { title: "What to include in a bug report", body: "Include your device, browser, game mode, the steps leading up to the issue, and what you expected. A screenshot can help." },
        { title: "Keep private details out", body: "Leave sign-in information, private chat, and active room codes out of screenshots or feedback you share publicly." },
      ]}
    />
  );
}
