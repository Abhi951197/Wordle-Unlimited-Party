import React, { useEffect, useState } from 'react';
import { Link, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';

const SITE_URL = 'https://wordle-unlimited-party.vercel.app';
export const infoColors = {
  bg: '#071610', panel: '#0e241b', card: '#10281f', line: '#29463a', ink: '#f0fff6',
  body: '#c3dbcd', soft: '#a6c2b4', mint: '#a5f5c1', deep: '#103c29',
  amber: '#f2cd7d', tile: '#2a4539',
};

type Section = { title: string; body: string; items?: string[] };
type Props = {
  path: string; title: string; description: string; eyebrow: string; sections: Section[];
  children?: React.ReactNode;
  noIndex?: boolean;
};
const primaryLinks = [
  { href: '/how-to-play', label: 'Guide' },
  { href: '/features', label: 'Features' },
  { href: '/leaderboard', label: 'Rankings' },
];
const footerLinks = [
  { href: '/', label: 'Play' }, ...primaryLinks, { href: '/contact', label: 'Feedback' },
  { href: '/privacy', label: 'Privacy' }, { href: '/terms', label: 'Terms' },
];
const pageArt: Record<string, { word: string; tag: string; line: string }> = {
  '/how-to-play': { word: 'SLATE', tag: 'THE FIRST GUESS', line: 'A good clue changes the next move.' },
  '/features': { word: 'PARTY', tag: 'THE PARTY BOARD', line: 'One room. Your choice of board.' },
  '/leaderboard': { word: 'SCORE', tag: 'THE SCOREBOARD', line: 'Every solved puzzle counts.' },
  '/privacy': { word: 'TRUST', tag: 'THE DETAILS', line: 'What the game uses and why.' },
  '/terms': { word: 'PLAYS', tag: 'FAIR PLAY', line: 'Simple rules for shared rooms.' },
  '/contact': { word: 'NOTES', tag: 'FEEDBACK', line: 'A good report starts with what happened.' },
};

function NavLink({ href, label, active = false, primary = false }: { href: string; label: string; active?: boolean; primary?: boolean }) {
  return (
    <Link href={href as Href} asChild>
      <Pressable accessibilityRole="link" accessibilityState={{ selected: active }}
        style={StyleSheet.flatten([styles.navLink, active && styles.navCurrent, primary && styles.play])}>
        <Text style={[styles.navText, active && styles.navCurrentText, primary && styles.playText]}>{label}</Text>
      </Pressable>
    </Link>
  );
}

function TileRow({ word }: { word: string }) {
  return <View style={styles.tiles} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {word.split('').map((letter, index) => (
      <View key={index} style={[styles.tile, index < 2 && styles.tileGreen, index === 2 && styles.tileGold]}>
        <Text style={[styles.tileText, index < 3 && styles.tileTextDark]}>{letter}</Text>
      </View>
    ))}
  </View>;
}

export function SeoInfoPage({ path, title, description, eyebrow, sections, children, noIndex = false }: Props) {
  const canonical = SITE_URL + path;
  const cleanTitle = title.replace(' - Wordle Unlimited Party', '').replace(' Wordle Unlimited Party', '');
  const art = pageArt[path] ?? pageArt['/features'];
  const { width } = useWindowDimensions();
  const [layoutReady, setLayoutReady] = useState(Platform.OS !== 'web');
  useEffect(() => { setLayoutReady(true); }, []);
  const compact = !layoutReady || width < 730;
  const legal = path === '/terms' || path === '/privacy';
  const showLegend = path === '/how-to-play';

  return (
    <ScrollView style={styles.root} contentContainerStyle={styles.scroll}>
      <Head>
        <title>{title}</title>
        <meta name="description" content={description} />
        <meta name="robots" content={noIndex ? "noindex,follow" : "index,follow"} />
        <meta name="application-name" content="Wordle Unlimited Party" />
        <link rel="canonical" href={canonical} />
        <link rel="icon" type="image/png" href="/favicon.png" />
        <link rel="apple-touch-icon" href="/favicon.png" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={canonical} />
        <meta property="og:site_name" content="Wordle Unlimited Party" />
        <meta property="og:image" content={SITE_URL + '/party-illustration.png'} />
        <meta name="twitter:title" content={title} />
        <meta name="twitter:description" content={description} />
        <meta name="twitter:image" content={SITE_URL + '/party-illustration.png'} />
      </Head>
      <View style={styles.shell}>
        <View style={styles.header}>
          <Link href="/" asChild>
            <Pressable accessibilityRole="link" accessibilityLabel="Wordle Unlimited Party home"
              style={styles.brand}>
              <View style={styles.logo}><Text style={styles.logoText}>W</Text></View>
              <View><Text style={styles.brandTitle}>Wordle Unlimited</Text><Text style={styles.brandCaption}>PARTY EDITION</Text></View>
            </Pressable>
          </Link>
          <NavLink href="/" label="Play now →" primary />
        </View>
        <View style={styles.nav}>
          {primaryLinks.map(item => <NavLink key={item.href} {...item} active={path === item.href} />)}
        </View>
        <View style={[styles.hero, !compact && styles.heroWide]}>
          <View style={styles.heroText}>
            <Text style={styles.eyebrow}>{eyebrow.toUpperCase()}</Text>
            <Text accessibilityRole="header" style={[styles.title, !compact && styles.titleWide]}>{cleanTitle}</Text>
            <Text style={styles.description}>{description}</Text>
          </View>
          {!legal && !compact && (
            <View style={styles.art}>
              <Text style={styles.artTag}>{art.tag}</Text>
              <TileRow word={art.word} />
              <Text style={styles.artLine}>{art.line}</Text>
            </View>
          )}
        </View>
        {showLegend && <View style={styles.legend}>
          {[
            { tone: styles.tileGreen, label: 'Correct spot' },
            { tone: styles.tileGold, label: 'Wrong spot' },
            { tone: styles.tileBase, label: 'Not in word' },
          ].map(item => <View key={item.label} style={styles.legendItem}>
            <View style={[styles.legendSwatch, item.tone]} />
            <Text style={styles.legendText}>{item.label}</Text>
          </View>)}
        </View>}
        {children}
        <View style={[styles.grid, !compact && !legal && styles.gridWide]}>
          {sections.map((section, index) => (
            <View key={section.title} style={[styles.section, !compact && !legal && styles.sectionWide]}>
              <View style={styles.sectionTop}>
                <Text style={styles.sectionNumber}>{String(index + 1).padStart(2, '0')}</Text>
                <Text accessibilityRole="header" style={styles.sectionTitle}>{section.title}</Text>
              </View>
              <Text style={styles.sectionBody}>{section.body}</Text>
              {section.items?.map(item => <View key={item} style={styles.item}>
                <Text style={styles.itemMark}>•</Text><Text style={styles.itemText}>{item}</Text>
              </View>)}
            </View>
          ))}
        </View>
        {!legal && <View style={styles.bottomCta}>
          <View style={styles.bottomCopy}>
            <Text style={styles.bottomTitle}>{path === '/leaderboard' ? 'Ready to post a score?' : 'Ready for the next word?'}</Text>
            <Text style={styles.bottomText}>Open a solo puzzle or start a room with friends.</Text>
          </View>
          <NavLink href="/" label="Back to game →" primary />
        </View>}
        <View style={styles.footer}>
          <Text style={styles.footerText}>WORDLE UNLIMITED PARTY</Text>
          <View style={styles.footerNav}>{footerLinks.map(item => <NavLink key={item.href} {...item} active={path === item.href} />)}</View>
        </View>
      </View>
    </ScrollView>
  );
}

const c = infoColors;
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: c.bg },
  scroll: { paddingHorizontal: 16, paddingBottom: 28, alignItems: 'center' },
  shell: { width: '100%', maxWidth: 1060 },
  header: { minHeight: 76, gap: 10, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  brand: { minHeight: 50, flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4, borderRadius: 9 },
  logo: { width: 36, height: 36, borderRadius: 9, backgroundColor: c.mint, alignItems: 'center', justifyContent: 'center' },
  logoText: { color: c.bg, fontSize: 22, fontWeight: '900' },
  brandTitle: { color: c.ink, fontSize: 15, fontWeight: '800' },
  brandCaption: { color: c.soft, fontSize: 9, letterSpacing: 1.7, fontWeight: '800', marginTop: 3 },
  nav: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 7, rowGap: 3, paddingBottom: 14 },
  navLink: { minHeight: 44, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  navText: { color: c.body, fontSize: 14, fontWeight: '700' },
  navCurrent: { backgroundColor: c.deep },
  navCurrentText: { color: c.mint },
  play: { backgroundColor: c.mint, paddingHorizontal: 14 },
  playText: { color: '#082417', fontWeight: '900' },
  pressed: { opacity: 0.8 },
  hero: { padding: 24, borderRadius: 20, borderWidth: 1, borderColor: c.line, backgroundColor: c.panel, marginBottom: 16 },
  heroWide: { flexDirection: 'row', alignItems: 'center', gap: 30, padding: 35, minHeight: 240 },
  heroText: { flex: 1, minWidth: 0 },
  eyebrow: { color: c.mint, letterSpacing: 2.4, fontSize: 11, fontWeight: '900', marginBottom: 11 },
  title: { color: c.ink, fontSize: 37, lineHeight: 43, fontWeight: '900', letterSpacing: -1.2 },
  titleWide: { fontSize: 54, lineHeight: 57, letterSpacing: -2 },
  description: { color: c.body, fontSize: 16, lineHeight: 24, marginTop: 11, maxWidth: 650 },
  art: { minWidth: 235, padding: 16, borderWidth: 1, borderColor: c.line, borderRadius: 13, backgroundColor: c.bg, gap: 11 },
  artTag: { color: c.soft, fontSize: 10, letterSpacing: 1.8, fontWeight: '800' },
  artLine: { color: c.body, fontSize: 12, lineHeight: 17, maxWidth: 215 },
  tiles: { flexDirection: 'row', gap: 6 },
  tile: { width: 36, height: 36, borderRadius: 6, backgroundColor: c.tile, alignItems: 'center', justifyContent: 'center' },
  tileBase: { backgroundColor: c.tile, borderWidth: 1, borderColor: c.soft },
  tileGreen: { backgroundColor: c.mint },
  tileGold: { backgroundColor: c.amber },
  tileText: { fontSize: 17, fontWeight: '900', color: c.ink },
  tileTextDark: { color: c.bg },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 13, padding: 14, borderWidth: 1, borderColor: c.line, borderRadius: 12, marginBottom: 16 },
  legendItem: { alignItems: 'center', flexDirection: 'row', gap: 7 },
  legendSwatch: { width: 14, height: 14, borderRadius: 3 },
  legendText: { color: c.body, fontSize: 13, fontWeight: '700' },
  grid: { gap: 12 },
  gridWide: { flexDirection: 'row', flexWrap: 'wrap' },
  section: { backgroundColor: c.card, borderWidth: 1, borderColor: c.line, borderRadius: 14, padding: 17 },
  sectionWide: { flexBasis: '47%', flexGrow: 1, minWidth: 0, padding: 22 },
  sectionTop: { flexDirection: 'row', alignItems: 'center', gap: 9, marginBottom: 8 },
  sectionNumber: { color: c.mint, backgroundColor: c.deep, borderRadius: 6, paddingHorizontal: 7, paddingVertical: 4, fontSize: 11, fontWeight: '900' },
  sectionTitle: { color: c.ink, fontSize: 18, fontWeight: '800', flexShrink: 1 },
  sectionBody: { color: c.body, fontSize: 15, lineHeight: 23, maxWidth: 760 },
  item: { flexDirection: 'row', gap: 7, marginTop: 6 },
  itemMark: { color: c.mint, fontSize: 15, fontWeight: '900' },
  itemText: { color: c.body, fontSize: 14, lineHeight: 21, flex: 1 },
  bottomCta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12, padding: 18, marginTop: 16, borderWidth: 1, borderColor: c.line, borderRadius: 14, backgroundColor: c.panel },
  bottomCopy: { flexShrink: 1, paddingRight: 5 },
  bottomTitle: { color: c.ink, fontSize: 17, fontWeight: '900' },
  bottomText: { color: c.body, fontSize: 14, lineHeight: 20, marginTop: 3 },
  footer: { borderTopWidth: 1, borderColor: c.line, marginTop: 25, paddingTop: 16, gap: 5 },
  footerText: { color: c.soft, fontSize: 10, fontWeight: '900', letterSpacing: 1.55 },
  footerNav: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 2, columnGap: 3, marginLeft: -10 },
});
