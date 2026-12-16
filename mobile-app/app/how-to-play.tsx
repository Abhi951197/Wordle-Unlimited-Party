import { SeoInfoPage } from '@/components/SeoInfoPage';

export default function HowToPlayPage() {
  return (
    <SeoInfoPage
      path="/how-to-play"
      title="How to Play Wordle Unlimited Party"
      eyebrow="The guide"
      description="Learn the clues, choose what to play, and make your next guess count."
      sections={[
        { title: "Start with five letters", body: "Enter a valid five-letter word, then submit it. Each tile shows what you learned. A correct letter can still be in the wrong position." },
        { title: "Use the clues", body: "Use green letters in the same positions and try yellow letters elsewhere. With repeated letters, the clues also reflect how many copies are in the answer." },
        { title: "Choose your mode", body: "Start a solo puzzle, try the daily word, or share a room code with friends. In a party room you can solve together on a shared board or play individual boards." },
        { title: "Learn from the answer", body: "Try a hint if you get stuck. After the puzzle, check the answer and its meaning. Higher difficulties restrict guesses or give you fewer tries." },
      ]}
    />
  );
}
