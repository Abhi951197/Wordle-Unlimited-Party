import React, { memo } from 'react';
import { Link } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

type PlayLobbyProps = {
  wide: boolean;
  light?: boolean;
  dailyStreak: number;
  dailyPending: boolean;
  onSolo: () => void;
  onDaily: () => void;
  onParty: () => void;
  onFriends: () => void;
  onRanks: () => void;
  onHelp: () => void;
  onSettings: () => void;
};

const SAMPLE = [
  { word: 'ADORE', tones: ['near', 'near', 'miss', 'miss', 'match'] },
  { word: 'SLATE', tones: ['miss', 'match', 'match', 'miss', 'match'] },
  { word: 'BLADE', tones: ['match', 'match', 'match', 'match', 'match'] },
] as const;

function LobbyButton({label, caption, marker, onPress, accent = false, theme}: {
  label: string; caption: string; marker: string; onPress: () => void; accent?: boolean; theme: typeof darkStyles;
}) {
  const css = theme;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityHint={caption}
      onPress={onPress} style={({pressed}) => [css.action, accent && css.actionPrimary, pressed && css.pressed]}>
      <View style={[css.actionMarker, accent && css.actionMarkerPrimary]}>
        <Text style={[css.markerText, accent && css.markerPrimaryText]}>{marker}</Text>
      </View>
      <View style={css.actionCopy}>
        <Text style={[css.actionTitle, accent && css.primaryInk]}>{label}</Text>
        <Text style={[css.actionCaption, accent && css.primaryCaption]}>{caption}</Text>
      </View>
      <Text style={[css.arrow, accent && css.primaryInk]} accessibilityElementsHidden importantForAccessibility="no">→</Text>
    </Pressable>
  );
}

export const PlayLobby = memo(function PlayLobby({
  wide, light, dailyStreak, dailyPending, onSolo, onDaily, onParty, onFriends, onRanks, onHelp, onSettings,
}: PlayLobbyProps) {
  const css = light ? lightStyles : darkStyles;
  return (
    <View style={css.shell}>
      <View style={[css.nav, !wide && css.navMobile]}>
        <View style={css.brand}>
          <View style={css.mark}><Text style={css.markText}>W</Text></View>
          <View>
            <Text style={css.brandName}>Wordle</Text>
            <Text style={css.brandSub}>UNLIMITED PARTY</Text>
          </View>
        </View>
        <View style={[css.links, !wide && css.linksMobile]}>
          <Pressable accessibilityRole="button" onPress={onFriends} style={css.navButton}>
            <Text style={css.navText}>Friends</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={onRanks} style={css.navButton}>
            <Text style={css.navText}>Leaderboard</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="How to play" onPress={onHelp} style={css.navButton}>
            <Text style={css.navText}>Help</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel="Settings" onPress={onSettings} style={css.navButton}>
            <Text style={css.navText}>Settings</Text>
          </Pressable>
        </View>
      </View>

      <View style={[css.hero, wide && css.heroWide]}>
        <View style={css.heroCopy}>
          <View style={css.badge}>
            <View style={css.badgeDot} />
            <Text style={css.badgeText}>THE WORD GAME THAT KEEPS GOING</Text>
          </View>
          <Text accessibilityRole="header" style={[css.headline, wide && css.headlineWide]}>
            Wordle{wide ? '\n' : ' '}<Text style={css.accentInk}>Unlimited Party</Text>
          </Text>
          <Text style={css.lede}>A new five-letter puzzle whenever you want. Play solo, take on the daily word, or invite friends with a room code.</Text>
          <View style={css.actions}>
            <LobbyButton theme={css} label="Play solo" caption="Unlimited practice · four difficulty levels" marker="01" onPress={onSolo} accent />
            <LobbyButton theme={css} label="Play with friends" caption="Create a room or join with a code" marker="02" onPress={onParty} />
          </View>
        </View>
        {wide && (
          <View style={css.art} accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
            <View style={css.artHeader}>
              <Text style={css.artNumber}>01 / THE GRID</Text>
              <Text style={css.artTag}>EXAMPLE</Text>
            </View>
            <View style={css.board}>
              {SAMPLE.map(({word, tones}) => (
                <View key={word} style={css.tileRow}>
                  {[...word].map((letter, index) => (
                    <View key={index} style={[css.tile, css[tones[index]]]}>
                      <Text style={[css.tileText, tones[index] !== 'miss' && css.primaryInk]}>{letter}</Text>
                    </View>
                  ))}
                </View>
              ))}
            </View>
            <Text style={css.artFoot}>Five letters. One good guess at a time.</Text>
          </View>
        )}
      </View>

      <View style={[css.extras, wide && css.extrasWide]}>
        <Pressable accessibilityRole="button" accessibilityLabel="Daily word" disabled={dailyPending} accessibilityState={{ busy: dailyPending, disabled: dailyPending }} onPress={onDaily}
          style={({pressed}) => [css.extraCard, pressed && css.pressed]}>
          <View style={[css.extraIcon, css.amberIcon]}><Text style={css.amberInk}>D</Text></View>
          <View style={css.extraCopy}>
            <Text style={css.extraMark}>TODAY’S PUZZLE</Text>
            <Text style={css.extraTitle}>{dailyPending ? 'Loading daily word…' : 'Daily word'}</Text>
            <Text style={css.extraCaption}>{dailyStreak > 0 ? `${dailyStreak}-day streak · keep it going` : 'One shared puzzle each day'}</Text>
          </View>
          <Text style={css.arrow}>→</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel="Word Master challenge"
          accessibilityHint="Start in a party room" onPress={onParty}
          style={({pressed}) => [css.extraCard, pressed && css.pressed]}>
          <View style={[css.extraIcon, css.lavenderIcon]}><Text style={css.lavenderInk}>W</Text></View>
          <View style={css.extraCopy}>
            <Text style={css.extraMark}>PARTY CHALLENGE</Text>
            <Text style={css.extraTitle}>Word Master</Text>
            <Text style={css.extraCaption}>Pick the word your friends race to guess</Text>
          </View>
          <Text style={css.arrow}>→</Text>
        </Pressable>
      </View>

      <View style={css.footer}>
        <Text style={css.footerBrand}>WORDLE UNLIMITED PARTY</Text>
        <View style={css.footerLinks}>
          <Link href={'/how-to-play' as never} style={css.footerLink}>How to play</Link>
          <Link href={'/features' as never} style={css.footerLink}>Features</Link>
          <Link href={'/privacy' as never} style={css.footerLink}>Privacy</Link>
          <Link href={'/terms' as never} style={css.footerLink}>Terms</Link>
        </View>
      </View>
    </View>
  );
});

const createLobbyStyles = (light = false) => StyleSheet.create({
  shell: { alignSelf:'center', width:'100%', maxWidth:1120, gap:14 },
  nav: { minHeight:62, flexDirection:'row', alignItems:'center', justifyContent:'space-between', gap:12, paddingHorizontal:8 },
  navMobile: { alignItems:'flex-start', flexDirection:'column', gap:5 },
  brand: { flexDirection:'row', alignItems:'center', gap:10 },
  mark: { width:42, height:42, borderRadius:12, backgroundColor:'#9BF0B0', alignItems:'center', justifyContent:'center', transform:[{rotate:'-6deg'}] },
  markText: { fontSize:24, fontWeight:'900', color:'#10291A' },
  brandName: { color:(light ? '#193023' : '#F3FAF5'), fontSize:20, fontWeight:'900', letterSpacing:-0.5 },
  brandSub: { color:(light ? '#526F61' : '#B9CFC2'), fontSize:9, fontWeight:'800', letterSpacing:1.5 },
  links: { flexDirection:'row', flexWrap:'wrap', alignItems:'center', gap:4 },
  linksMobile: { marginLeft:-8 },
  navButton: { minHeight:44, justifyContent:'center', paddingHorizontal:8, borderRadius:8 },
  navText: { color:(light ? '#294C3B' : '#C9DBD0'), fontSize:13, fontWeight:'700' },
  hero: { borderRadius:24, borderWidth:1, borderColor:(light ? '#C5DACE' : '#2D4A3C'), backgroundColor:(light ? '#E6F4EB' : '#122820'), padding:18, gap:22 },
  heroWide: { flexDirection:'row', alignItems:'stretch', padding:32, gap:30 },
  heroCopy: { flexGrow:1, flexShrink:1, minWidth:0, justifyContent:'center' },
  badge: { alignSelf:'flex-start', flexDirection:'row', alignItems:'center', gap:6, minHeight:26, borderRadius:15, backgroundColor:(light ? '#D0E8D9' : '#213A2E'), paddingHorizontal:9, paddingVertical:5 },
  badgeDot: { width:6, height:6, borderRadius:3, backgroundColor:'#9BF0B0' },
  badgeText: { color:(light ? '#25583B' : '#C5E8CD'), fontSize:9, fontWeight:'800', letterSpacing:0.75 },
  headline: { color:(light ? '#193023' : '#F3FAF5'), fontSize:37, lineHeight:42, fontWeight:'900', letterSpacing:-1.25, marginTop:12 },
  headlineWide: { fontSize:66, lineHeight:69, letterSpacing:-3 },
  accentInk: { color:light ? '#226B44' : '#9BF0B0' },
  lede: { color:(light ? '#355947' : '#C1D3C8'), maxWidth:440, fontSize:15, lineHeight:23, marginTop:10 },
  actions: { marginTop:18, gap:8 },
  action: { minHeight:60, flexDirection:'row', alignItems:'center', gap:10, backgroundColor:(light ? '#F8FFF9' : '#233B30'), borderWidth:1, borderColor:(light ? '#ABCBB8' : '#466154'), borderRadius:14, padding:9 },
  actionPrimary: { backgroundColor:'#9BF0B0', borderColor:'#9BF0B0' },
  pressed: { opacity:0.80 },
  actionMarker: { width:34, height:34, alignItems:'center', justifyContent:'center', backgroundColor:(light ? '#D8EEDF' : '#344F41'), borderRadius:9 },
  actionMarkerPrimary: { backgroundColor:'#C5F6CF' },
  markerText: { color:(light ? '#204A32' : '#E4F9E8'), fontSize:12, fontWeight:'900' },
  markerPrimaryText: { color:'#173521' },
  actionCopy: { flex:1 },
  actionTitle: { color:(light ? '#183823' : '#F4FBF6'), fontSize:16, fontWeight:'900' },
  actionCaption: { color:(light ? '#42624F' : '#C2D4CA'), fontSize:12, lineHeight:16, marginTop:2 },
  primaryInk: { color:'#112619' },
  primaryCaption: { color:'#2E513A' },
  arrow: { color:(light ? '#2A6744' : '#BFE6CA'), fontSize:21, fontWeight:'700', marginRight:4 },
  art: { width:'39%', minWidth:270, borderWidth:1, borderColor:(light ? '#B8D5C4' : '#365647'), backgroundColor:(light ? '#D4EADC' : '#1A3228'), alignItems:'center', justifyContent:'space-between', borderRadius:20, padding:16, gap:20 },
  artHeader: { flexDirection:'row', justifyContent:'space-between', alignItems:'center', alignSelf:'stretch' },
  artNumber: { color:(light ? '#315647' : '#BAD0C2'), fontSize:11, fontWeight:'800', letterSpacing:1.4 },
  artTag: { color:(light ? '#254C35' : '#DCECE1'), backgroundColor:(light ? '#BBDCC8' : '#324C3F'), paddingHorizontal:8, paddingVertical:5, borderRadius:10, overflow:'hidden', fontSize:10, fontWeight:'800', letterSpacing:0.8 },
  board: { gap:6 },
  tileRow: { flexDirection:'row', gap:6 },
  tile: { width:44, height:44, alignItems:'center', justifyContent:'center', borderRadius:8, borderWidth:1 },
  miss: { backgroundColor:'#314B3F', borderColor:'#537062' },
  near: { backgroundColor:'#F5CD74', borderColor:'#F5CD74' },
  match: { backgroundColor:'#9BF0B0', borderColor:'#9BF0B0' },
  tileText: { color:'#F5FBF7', fontSize:22, fontWeight:'900' },
  artFoot: { color:(light ? '#305542' : '#C6DACC'), fontSize:12, fontWeight:'600', textAlign:'center' },
  extras: { gap:8 },
  extrasWide: { flexDirection:'row', gap:14 },
  extraCard: { flex:1, minHeight:78, borderWidth:1, borderColor:(light ? '#C5D8CB' : '#2D4539'), borderRadius:17, backgroundColor:(light ? '#F8FFF9' : '#162821'), padding:12, gap:12, flexDirection:'row', alignItems:'center' },
  extraIcon: { width:40, height:40, borderRadius:10, alignItems:'center', justifyContent:'center' },
  amberIcon: { backgroundColor:(light ? '#F6E5B1' : '#433620') },
  amberInk: { color:light ? '#74510C' : '#F5CD74', fontWeight:'900', fontSize:19 },
  lavenderIcon: { backgroundColor:(light ? '#E8DDF9' : '#362B48') },
  lavenderInk: { color:(light ? '#5B3886' : '#DDC9FF'), fontWeight:'900', fontSize:19 },
  extraCopy: { flex:1 },
  extraMark: { color:(light ? '#456956' : '#B8CBBD'), letterSpacing:0.95, fontSize:9, fontWeight:'800' },
  extraTitle: { color:(light ? '#183823' : '#F4FBF6'), fontSize:16, fontWeight:'900', marginTop:2 },
  extraCaption: { color:(light ? '#385947' : '#BCD0C3'), fontSize:12, lineHeight:16, marginTop:2 },
  footer: { flexDirection:'row', justifyContent:'space-between', gap:7, flexWrap:'wrap', alignItems:'center', paddingHorizontal:6, paddingVertical:2 },
  footerBrand: { color:(light ? '#456956' : '#AFC2B6'), letterSpacing:1, fontSize:9, fontWeight:'800' },
  footerLinks: { flexDirection:'row', flexWrap:'wrap', gap:13 },
  footerLink: { color:(light ? '#2B5740' : '#C0D2C6'), fontSize:12, fontWeight:'700', paddingVertical:10, textDecorationLine:'underline' },
});

const darkStyles = createLobbyStyles();
const lightStyles = createLobbyStyles(true);
