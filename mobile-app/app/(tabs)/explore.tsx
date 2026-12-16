import { SeoInfoPage, infoColors as c } from '@/components/SeoInfoPage';
import { useGameState } from '@/store/GameState';
import { StyleSheet, Text, View } from 'react-native';

export default function StatsPage() {
  const { stats } = useGameState();
  const winRate = stats.gamesPlayed ? Math.round(stats.wins / stats.gamesPlayed * 100) : 0;
  const max = Math.max(1, ...stats.guessDistribution);
  return (
    <SeoInfoPage path="/explore" title="Your statistics - Wordle Unlimited Party" eyebrow="Your games" noIndex
      description="See your wins, streaks and guess history from this device." sections={[]}>
      <View style={styles.summary}>
        {([
          ['Played', stats.gamesPlayed], ['Win rate', `${winRate}%`], ['Current streak', stats.currentStreak], ['Best streak', stats.maxStreak],
        ]).map(([label, value]) => <View key={label} style={styles.card}>
          <Text style={styles.number}>{value}</Text><Text style={styles.label}>{label}</Text>
        </View>)}
      </View>
      <View style={styles.history}>
        <Text accessibilityRole="header" style={styles.title}>Guess distribution</Text>
        {stats.wins ? stats.guessDistribution.map((value, i) => (
          <View key={i} accessible accessibilityLabel={`${i + 1} guesses: ${value} wins`} style={styles.row}>
            <Text style={styles.label}>{i + 1}</Text>
            <View style={styles.track}><View style={[styles.bar, { width: `${value / max * 100}%` }]} /></View>
            <Text style={styles.label}>{value}</Text>
          </View>
        )) : <Text style={styles.label}>Your first solved puzzle will appear here.</Text>}
      </View>
    </SeoInfoPage>
  );
}
const styles = StyleSheet.create({
  summary: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12 },
  card: { minWidth: 130, flexGrow: 1, backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 16, gap: 4 },
  number: { fontSize: 26, fontWeight: '900', color: c.mint },
  label: { fontSize: 14, color: c.body },
  title: { fontSize: 20, fontWeight: '800', color: c.ink },
  history: { backgroundColor: c.card, borderColor: c.line, borderWidth: 1, borderRadius: 14, padding: 16, gap: 10 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  track: { flex: 1, borderRadius: 4, backgroundColor: c.tile, overflow: 'hidden', height: 10 },
  bar: { backgroundColor: c.mint, height: 10 },
});
