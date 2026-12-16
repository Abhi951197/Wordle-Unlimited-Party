import { SeoInfoPage } from '@/components/SeoInfoPage';

export default function FeaturesPage() {
  return (
    <SeoInfoPage
      path="/features"
      title="Features - Wordle Unlimited Party"
      eyebrow="Ways to play"
      description="Unlimited solo puzzles, a daily word, and party rooms you can share with friends."
      sections={[
        { title: "Solo or daily", body: "Start a fresh puzzle whenever you like, or choose the daily word for one shared challenge." },
        { title: "Rooms by code or link", body: "Create a room, then send friends the code or invite link. They can join in their browser without installing anything." },
        { title: "Shared or individual boards", body: "Solve one board together or let everyone guess on their own board while staying in the same room." },
        { title: "More than a green square", body: "Choose a difficulty, use a hint when you need one, and read the answer’s meaning after the puzzle." },
      ]}
    />
  );
}
