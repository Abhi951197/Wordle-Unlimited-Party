import { SeoInfoPage, infoColors as c } from '@/components/SeoInfoPage';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

const API_URL = (process.env.EXPO_PUBLIC_API_URL || 'http://127.0.0.1:8000').replace(/\/+$/, '');
const scopes = [
  { value: 'overall', label: 'Overall' }, { value: 'easy', label: 'Easy' },
  { value: 'moderate', label: 'Moderate' }, { value: 'difficult', label: 'Difficult' }, { value: 'prodigy', label: 'Prodigy' },
];
type Period = 'weekly' | 'all_time';
type Entry = { user_id: string; rank: number; username: string; emoji: string; score: number };
type Result = { key: string; rows: Entry[] } | { key: string; error: true };

function PublicRankings() {
  const [scope, setScope] = useState('overall');
  const [period, setPeriod] = useState<Period>('weekly');
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, setAttempt] = useState(0);
  const key = scope + ':' + period + ':' + attempt;
  useEffect(() => {
    let current = true;
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    async function load() {
      try {
        const query = new URLSearchParams({ scope, period, limit: '10' });
        const response = await fetch(API_URL + '/leaderboard?' + query, { signal: controller.signal });
        if (!response.ok) throw new Error('Leaderboard unavailable');
        const page = await response.json();
        if (!Array.isArray(page.entries)) throw new Error('Unexpected leaderboard response');
        if (current) setResult({ key, rows: page.entries });
      } catch {
        if (current) setResult({ key, error: true });
      } finally {
        clearTimeout(timeout);
      }
    }
    void load();
    return () => { current = false; clearTimeout(timeout); controller.abort(); };
  }, [key, period, scope]);

  const active = result?.key === key ? result : null;
  const filter = (label: string, action: () => void, selected: boolean) => (
    <Pressable key={label} accessibilityRole="button" accessibilityState={{ selected }}
      onPress={action} style={({ pressed }) => [s.filter, selected && s.selected, pressed && s.pressed]}>
      <Text style={[s.filterText, selected && s.selectedText]}>{label}</Text>
    </Pressable>
  );
  return (
    <View style={s.card}>
      <Text accessibilityRole="header" style={s.title}>Live top 10</Text>
      <View style={s.filters}>{filter('This week', () => setPeriod('weekly'), period === 'weekly')}{filter('All time', () => setPeriod('all_time'), period === 'all_time')}</View>
      <View style={s.filters}>{scopes.map(item => filter(item.label, () => setScope(item.value), scope === item.value))}</View>
      {!active ? <View style={s.status}><ActivityIndicator color={c.mint} /><Text accessibilityLiveRegion="polite" style={s.hint}>Loading rankings…</Text></View>
        : 'error' in active ? <View style={s.status}><Text accessibilityLiveRegion="polite" style={s.hint}>Rankings couldn’t load.</Text>{filter('Try again', () => setAttempt(n => n + 1), false)}</View>
          : active.rows.length === 0 ? <View style={s.status}><Text accessibilityLiveRegion="polite" style={s.hint}>No scores in this ranking yet.</Text></View>
            : <View style={s.list}>{active.rows.map(entry => (
              <View style={s.row} key={entry.user_id} accessible accessibilityLabel={'Rank ' + entry.rank + ', ' + entry.username + ', ' + entry.score + ' points'}>
                <Text style={[s.rank, entry.rank === 1 && s.first]}>#{entry.rank}</Text>
                <Text style={s.player} numberOfLines={1}>{entry.emoji} {entry.username}</Text>
                <Text style={s.score}>{entry.score.toLocaleString()} pts</Text>
              </View>
            ))}</View>}
    </View>
  );
}

export default function LeaderboardPage() {
  return (
    <SeoInfoPage path="/leaderboard" title="Leaderboard - Wordle Unlimited Party" eyebrow="Rankings"
      description="See who’s leading this week or all time, and learn how wins turn into points."
      sections={[
        { title: 'How to get ranked', body: 'Choose a public username in the game, then complete puzzles. No account login is required; your profile is remembered on this device.' },
        { title: 'How scoring works', body: 'Wins earn a base score for the selected difficulty. Solving in fewer guesses and without hints can earn extra points. Hints can reduce the score.',
          items: ['Base points: Easy 100 · Moderate 140 · Difficult 180 · Prodigy 250', 'Efficiency: +10 points per remaining guess', 'No hints: +15 points; each hint used: −10 points'] },
      ]}>
      <PublicRankings />
    </SeoInfoPage>
  );
}

const s = StyleSheet.create({
  card: { backgroundColor: c.card, borderRadius: 14, borderWidth: 1, borderColor: c.line, padding: 16, marginBottom: 15, gap: 9 },
  title: { color: c.ink, fontSize: 22, fontWeight: '900' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  filter: { borderRadius: 8, paddingHorizontal: 10, minHeight: 44, borderColor: c.line, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  selected: { backgroundColor: c.deep, borderColor: c.mint },
  filterText: { color: c.body, fontWeight: '700', fontSize: 13 },
  selectedText: { color: c.mint },
  pressed: { opacity: 0.8 },
  status: { minHeight: 62, alignItems: 'center', flexDirection: 'row', flexWrap: 'wrap', gap: 9 },
  hint: { color: c.body, fontSize: 14 },
  list: { marginTop: 3 },
  row: { borderTopWidth: 1, borderColor: c.line, minHeight: 47, flexDirection: 'row', gap: 9, alignItems: 'center' },
  rank: { width: 38, color: c.soft, fontWeight: '700', fontVariant: ['tabular-nums'] },
  first: { color: c.amber, fontWeight: '900' },
  player: { flex: 1, color: c.ink, fontWeight: '800', fontSize: 14 },
  score: { color: c.mint, fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
});
