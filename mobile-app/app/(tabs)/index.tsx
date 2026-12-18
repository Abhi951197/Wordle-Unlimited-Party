import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
  useWindowDimensions,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Haptics from 'expo-haptics';
import Animated, { FadeIn, FadeOut } from 'react-native-reanimated';
import { Keyboard } from '@/components/Keyboard';
import { GAME_TONES, GameButton, GameSheet, GameTag, gameStyles, GameplayTone } from '@/components/GameplayUI';
import { PlayLobby } from '@/components/PlayLobby';
import { PanelAction, PanelChoice, PanelSection, WordlePanel, type PanelPalette } from '@/components/WordlePanel';
import { VoiceControls } from '@/components/VoiceControls';
import { WordGrid } from '@/components/WordGrid';
import { AchievementProgress, ActiveBoard, ChatMessage, FriendPlayer, LeaderboardEntry, LeaderboardResponse, PublicPlayer, PublicProfile, PublicStatsScope, useGameState } from '@/store/GameState';
import { trackEvent } from '@/utils/analytics';

const DIFF_META: Record<string, { color: string; label: string; desc: string; guesses: string; mark: string }> = {
  easy: { color: '#16C75A', label: 'Easy', desc: 'Classic Wordle rules', guesses: '6 guesses', mark: 'E' },
  moderate: { color: '#FACC15', label: 'Moderate', desc: 'Reuse confirmed letters', guesses: '6 guesses', mark: 'M' },
  difficult: { color: '#EF4444', label: 'Difficult', desc: 'Confirmed letters plus bans', guesses: '6 guesses', mark: 'D' },
  prodigy: { color: '#8B5CF6', label: 'Prodigy', desc: 'Hard rules, only 4 chances', guesses: '4 guesses', mark: 'P' },
};

type AppView = 'splash' | 'mode' | 'difficulty' | 'party' | 'roomCreated' | 'solo';
type PlayMode = 'solo' | 'party';
type StatsTab = 'overall' | 'easy' | 'moderate' | 'difficult' | 'prodigy';
type LeaderboardTab = StatsTab | 'rules';
type LeaderboardPeriod = 'weekly' | 'all_time';

interface RecentRoom {
  roomId: string;
  name: string;
  joinedAt: string;
}

interface AppSettings {
  sound: boolean;
  vibration: boolean;
  voiceChat: boolean;
  defaultDifficulty: string;
  theme: 'dark' | 'light';
}

const RECENT_ROOMS_KEY = 'word_recent_rooms';
const SETTINGS_KEY = 'word_app_settings';
const PLAYER_EMOJIS = ['🙂', '😎', '🔥', '🚀', '🧠', '🎯', '⭐', '👑', '🍀', '⚡'];
const EMOJI_GROUPS = [
  ['🙂', '😀', '😄', '😎', '🤩', '😂', '🥳', '🤝'],
  ['🔥', '🚀', '⚡', '🎯', '🏆', '⭐', '💎', '🍀'],
  ['👑', '🧠', '🎮', '🎲', '💬', '☕', '🌙', '🌈'],
];
const QUICK_CHATS = ['Nice guess', 'Try vowels', 'I have an idea', 'Go for it', 'One more', 'Share board?'];

const PALETTES = {
  dark: {
    bg: '#0D1915', surface: '#162A21', panel: '#11231B', input: '#0E1E17', border: '#2F4D3F',
    text: '#F2FFF6', muted: '#B4CABC', subtle: '#D5E7DC', accent: '#9BF0B0', blue: '#91C3FF',
    purple: '#8B5CF6', danger: '#EF4444', warning: '#FACC15', overlay: 'rgba(0,0,0,0.68)',
  },
  light: {
    bg: '#F2F8F3', surface: '#E8F3EA', panel: '#FFFFFF', input: '#F6FBF7', border: '#C6DACC',
    text: '#14271B', muted: '#465F50', subtle: '#304A3A', accent: '#226B44', blue: '#245BB1',
    purple: '#7C3AED', danger: '#DC2626', warning: '#D97706', overlay: 'rgba(15,23,42,0.26)',
  },
} as const;
type Palette = (typeof PALETTES)[keyof typeof PALETTES];

const ToastBanner: React.FC<{ message: string; type: 'error' | 'warning' | 'info' }> = ({ message, type }) => {
  const bg = type === 'error' ? '#EF4444' : type === 'warning' ? '#FACC15' : '#16C75A';
  return (
    <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(220)} style={[styles.toast, { backgroundColor: bg }]}>
      <Text style={[styles.toastText, type === 'warning' && styles.warningToastText]}>{message}</Text>
    </Animated.View>
  );
};

export default function GameScreen() {
  const {
    startGame, startDailyGame, createRoom, joinRoom, leaveRoom, createSharedGame, createIndividualGame, createWordChallenge, changeRoomDifficulty,
    registerLeaderboardProfile, checkUsername, fetchLeaderboard, fetchPublicProfile, leaderboardProfile,
    friendsState, pendingPartyInvite, fetchFriends, searchPlayers, sendFriendRequest, respondFriendRequest, removeFriend, inviteFriendToRoom, respondPartyInvite, clearPendingPartyInvite,
    setActiveBoard, requestShareBoard, respondToShareRequest, gameStatus, currentGuess,
    addLetter, removeLetter, submitGuess, guesses, results, wordLength, letterStates,
    sessionId, difficulty, roomId, playerId, playerEmoji, roomPlayers, maxRoomPlayers, typingPlayerName, typingPlayerEmoji, livekit, activeBoard,
    wordChallenge, shareRequest, chatMessages, sendChatMessage, stats, invalidShake, lastSubmittedRow, answer, answerInfo, maxGuesses, toast, dailyDate, dailyStreak,
    getHint, hints, hintsUsed,
  } = useGameState();

  const { width, height } = useWindowDimensions();
  const [layoutReady, setLayoutReady] = useState(Platform.OS !== 'web');
  useEffect(() => { setLayoutReady(true); }, []);
  const isWide = layoutReady && width >= 760;
  const isShort = layoutReady && height < 740;
  const supportsVibration = Platform.OS !== 'web'
    || (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function');
  const [view, setView] = useState<AppView>('mode');
  const [selectedMode, setSelectedMode] = useState<PlayMode>('solo');
  const [diffModal, setDiffModal] = useState(false);
  const [statsModal, setStatsModal] = useState(false);
  const [helpModal, setHelpModal] = useState(false);
  const [roomModal, setRoomModal] = useState(false);
  const [settingsModal, setSettingsModal] = useState(false);
  const [emojiModal, setEmojiModal] = useState(false);
  const [chatModal, setChatModal] = useState(false);
  const [hintModal, setHintModal] = useState(false);
  const [leaderboardModal, setLeaderboardModal] = useState(false);
  const [profileModal, setProfileModal] = useState(false);
  const [friendsModal, setFriendsModal] = useState(false);
  const [friendSearch, setFriendSearch] = useState('');
  const [friendResults, setFriendResults] = useState<PublicPlayer[]>([]);
  const [friendSearching, setFriendSearching] = useState(false);
  const [openFriendMenuId, setOpenFriendMenuId] = useState<string | null>(null);
  const [pendingInviteUserId, setPendingInviteUserId] = useState<string | null>(null);
  const [pendingInviteStartedAt, setPendingInviteStartedAt] = useState(0);
  const [leaderboardTab, setLeaderboardTab] = useState<LeaderboardTab>('overall');
  const [leaderboardPeriod, setLeaderboardPeriod] = useState<LeaderboardPeriod>('weekly');
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardResponse | null>(null);
  const [leaderboardLoading, setLeaderboardLoading] = useState(false);
  const ranksRequest = useRef(0);
  const [friendsLoading, setFriendsLoading] = useState(false);
  const [friendsFailed, setFriendsFailed] = useState(false);
  const [usernameSaving, setUsernameSaving] = useState(false);
  const [profileNext, setProfileNext] = useState<'friends' | 'leaderboard' | null>(null);
  const [publicProfileModal, setPublicProfileModal] = useState(false);
  const [publicProfile, setPublicProfile] = useState<PublicProfile | null>(null);
  const [publicProfileLoading, setPublicProfileLoading] = useState(false);
  const [publicProfileTab, setPublicProfileTab] = useState<StatsTab>('overall');
  const [usernameInput, setUsernameInput] = useState('');
  const [usernameStatus, setUsernameStatus] = useState('');
  const [seenChatId, setSeenChatId] = useState<string | null>(null);
  const [chatPopupVisible, setChatPopupVisible] = useState(false);
  const [challengeSetupOpen, setChallengeSetupOpen] = useState(false);
  const [challengeWord, setChallengeWord] = useState('');
  const [challengeError, setChallengeError] = useState('');
  const [roomName, setRoomName] = useState('');
  const [selectedEmoji, setSelectedEmoji] = useState('🙂');
  const [nameError, setNameError] = useState('');
  const [recentWarning, setRecentWarning] = useState('');
  const [gridSize, setGridSize] = useState({ width: 0, height: 0 });
  const [joinCode, setJoinCode] = useState('');
  const [gameRequest, setGameRequest] = useState<'solo' | 'daily' | null>(null);
  const [partyEntry, setPartyEntry] = useState<'create' | 'join'>('create');
  const [inviteJoining, setInviteJoining] = useState(false);
  const [challengeStarting, setChallengeStarting] = useState(false);
  const [hintPending, setHintPending] = useState(false);
  const [resultPending, setResultPending] = useState(false);
  const nextPuzzleInFlight = useRef(false);
  const [gameTransitionError, setGameTransitionError] = useState('');
  const [startNotice, setStartNotice] = useState('');
  const chatScrollRef = useRef<ScrollView>(null);
  const [partyRequest, setPartyRequest] = useState<'create' | 'join' | null>(null);
  const [inviteFeedback, setInviteFeedback] = useState('');
  const [chatInput, setChatInput] = useState('');
  const [recentRooms, setRecentRooms] = useState<RecentRoom[]>([]);
  const [settings, setSettings] = useState<AppSettings>({ sound: true, vibration: true, voiceChat: true, defaultDifficulty: 'easy', theme: 'dark' });
  const [statsTab, setStatsTab] = useState<StatsTab>('overall');
  const [resultSessionId, setResultSessionId] = useState<string | null>(null);
  const autoShownResults = useRef(new Set<string>());
  const showResultOverlay = !!sessionId && resultSessionId === sessionId && gameStatus !== 'playing';
  const closeResult = () => setResultSessionId(null);
  const openResult = () => {
    if (!sessionId || gameStatus === 'playing') return;
    autoShownResults.current.add(sessionId);
    setResultSessionId(sessionId);
  };
  const palette = PALETTES[settings.theme];
  const gameTone = GAME_TONES[settings.theme];
  const themed = useMemo(() => createThemeStyles(palette), [palette]);
  const latestChat = chatMessages[chatMessages.length - 1];
  const hasUnreadChat = !!latestChat && latestChat.message_id !== seenChatId;

  useEffect(() => {
    if (!latestChat || latestChat.message_id === seenChatId) return;
    setChatPopupVisible(true);
    const timer = setTimeout(() => setChatPopupVisible(false), 3000);
    return () => clearTimeout(timer);
  }, [latestChat?.message_id, seenChatId]);

  useEffect(() => {
    if (chatModal && latestChat) {
      setSeenChatId(latestChat.message_id);
      setChatPopupVisible(false);
    }
  }, [chatModal, latestChat?.message_id]);

  useEffect(() => {
    if (!pendingPartyInvite) return;
    const createdAt = new Date(pendingPartyInvite.created_at).getTime();
    const elapsed = Number.isFinite(createdAt) ? Date.now() - createdAt : 0;
    const remaining = Math.max(((pendingPartyInvite.expires_in ?? 30) * 1000) - elapsed, 0);
    const timer = setTimeout(() => {
      void respondPartyInvite(pendingPartyInvite.invite_id, false);
      clearPendingPartyInvite();
    }, remaining || 100);
    return () => clearTimeout(timer);
  }, [pendingPartyInvite?.invite_id]);

  useEffect(() => {
    if (!pendingInviteUserId) return;
    if (Date.now() - pendingInviteStartedAt < 1500) return;
    const stillPending = friendsState?.outgoing_party_invites?.some(invite => invite.to_player.user_id === pendingInviteUserId);
    if (friendsState && !stillPending) setPendingInviteUserId(null);
  }, [friendsState?.outgoing_party_invites?.length, pendingInviteUserId, pendingInviteStartedAt]);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const roomParam = new URLSearchParams(window.location.search).get('room');
    if (!roomParam) return;
    setJoinCode(roomParam.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6));
    setPartyEntry('join');
    if (!roomId) {
      setSelectedMode('party');
      setView('party');
    }
  }, [roomId]);

  useEffect(() => {
    if (!roomId) return;
    if (view === 'splash') setView('party');
  }, [roomId, view]);

  useEffect(() => {
    AsyncStorage.getItem(RECENT_ROOMS_KEY).then(value => {
      if (value) setRecentRooms(JSON.parse(value));
    });
    AsyncStorage.getItem(SETTINGS_KEY).then(value => {
      if (value) setSettings(prev => ({ ...prev, ...JSON.parse(value) }));
    });
  }, []);

  useEffect(() => {
    if (!sessionId || gameStatus === 'playing' || (view !== 'solo' && (view !== 'party' || !roomId))
      || autoShownResults.current.has(sessionId)) return;
    const timer = setTimeout(() => {
      if (autoShownResults.current.has(sessionId)) return;
      autoShownResults.current.add(sessionId);
      playFeedback(gameStatus === 'won' ? 'win' : 'submit', false);
      setResultSessionId(sessionId);
    }, 1000);
    return () => clearTimeout(timer);
  }, [gameStatus, sessionId, view, roomId]);

  useEffect(() => {
    if (!leaderboardProfile) return;
    setRoomName(leaderboardProfile.username);
    setSelectedEmoji(leaderboardProfile.emoji || selectedEmoji);
  }, [leaderboardProfile?.user_id]);

  useEffect(() => {
    if (!friendsModal || friendSearch.trim().length < 2) {
      setFriendResults([]);
      setFriendSearching(false);
      return;
    }
    let cancelled = false;
    setFriendSearching(true);
    const timer = setTimeout(async () => {
      const results = await searchPlayers(friendSearch);
      if (!cancelled) {
        setFriendResults(results);
        setFriendSearching(false);
      }
    }, 260);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [friendsModal, friendSearch]);

  useEffect(() => {
    if (roomId) void saveRecentRoom(roomId, roomName);
  }, [roomId]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((view !== 'solo' && !(view === 'party' && roomId)) || gameStatus !== 'playing') return;
      if (chatModal || hintModal || roomModal || diffModal || settingsModal || helpModal || friendsModal || leaderboardModal || showResultOverlay || challengeSetupOpen) return;
      if (event.isComposing || event.defaultPrevented || !sessionId) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      const tagName = target?.tagName?.toLowerCase();
      if (tagName === 'input' || tagName === 'textarea' || tagName === 'select' || target?.isContentEditable) return;
      if (event.key === 'Enter' && (tagName === 'button' || tagName === 'a' || target?.closest('[role=button], [role=link]'))) return;
      if (event.key === 'Backspace') {
        event.preventDefault();
        playFeedback('delete');
        removeLetter();
      } else if (event.key === 'Enter') {
        event.preventDefault();
        playFeedback('submit');
        void submitGuess();
      } else if (/^[a-zA-Z]$/.test(event.key)) {
        event.preventDefault();
        playFeedback('key');
        addLetter(event.key.toUpperCase());
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [view, roomId, sessionId, gameStatus, settings.sound, settings.vibration, addLetter, removeLetter, submitGuess, chatModal, hintModal, roomModal, diffModal, settingsModal, helpModal, friendsModal, leaderboardModal, showResultOverlay, challengeSetupOpen]);

  const activeMeta = DIFF_META[difficulty] ?? DIFF_META.easy;
  const shareFromMe = shareRequest?.from_player_id === playerId;
  const hasShareForMe = !!shareRequest && !shareFromMe;

  const featureLine = useMemo(() => ['Solo & Party Mode', 'Daily Puzzle', 'Room Codes', 'Multiple Difficulties'], []);

  const saveRecentRoom = async (nextRoomId: string, name: string) => {
    const next: RecentRoom = { roomId: nextRoomId, name: name.trim() || 'My Room', joinedAt: new Date().toISOString() };
    const merged = [next, ...recentRooms.filter(room => room.roomId !== nextRoomId)].slice(0, 5);
    setRecentRooms(merged);
    await AsyncStorage.setItem(RECENT_ROOMS_KEY, JSON.stringify(merged));
  };

  const updateSetting = async <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(next));
  };

  const chooseRecentRoom = (recent: RecentRoom) => {
    setRecentWarning('');
    setJoinCode(recent.roomId);
    setPartyEntry('join');
  };

  const sendChat = async (text: string) => {
    const message = text.trim();
    if (!message) return;
    const sent = await sendChatMessage(message);
    if (sent) {
      setChatInput('');
      setChatPopupVisible(false);
    }
  };

  const refreshLeaderboard = async (scope: LeaderboardTab = leaderboardTab, period: LeaderboardPeriod = leaderboardPeriod) => {
    if (scope === 'rules') return;
    const request = ++ranksRequest.current;
    setLeaderboardLoading(true);
    const data = await fetchLeaderboard(scope, period);
    if (request !== ranksRequest.current) return;
    setLeaderboardData(data);
    setLeaderboardLoading(false);
  };

  const openLeaderboard = async (scope: LeaderboardTab = 'overall', period: LeaderboardPeriod = leaderboardPeriod) => {
    setLeaderboardTab(scope);
    setLeaderboardPeriod(period);
    setLeaderboardModal(true);
    if (scope !== 'rules') await refreshLeaderboard(scope, period);
  };

  const selectLeaderboardPeriod = async (period: LeaderboardPeriod) => {
    setLeaderboardPeriod(period);
    if (leaderboardTab !== 'rules') await refreshLeaderboard(leaderboardTab, period);
  };

  const openPublicProfile = async (entry: LeaderboardEntry) => {
    setPublicProfileModal(true);
    setPublicProfileLoading(true);
    setPublicProfileTab('overall');
    setPublicProfile(null);
    const profile = await fetchPublicProfile(entry.user_id);
    setPublicProfile(profile);
    setPublicProfileLoading(false);
  };

  const openPlayerProfile = async (player: PublicPlayer) => {
    setPublicProfileModal(true);
    setPublicProfileLoading(true);
    setPublicProfileTab('overall');
    setPublicProfile(null);
    const profile = await fetchPublicProfile(player.user_id);
    setPublicProfile(profile);
    setPublicProfileLoading(false);
  };

  const isFriend = (userId?: string) => !!userId && !!friendsState?.friends.some(friend => friend.user_id === userId);
  const hasOutgoingFriendRequest = (userId?: string) => !!userId && !!friendsState?.outgoing_requests.some(request => request.to_player?.user_id === userId);

  const loadFriendsPanel = async () => {
    setFriendsLoading(true);
    setFriendsFailed(false);
    try {
      const loaded = await fetchFriends();
      if (!loaded) setFriendsFailed(true);
    } finally {
      setFriendsLoading(false);
    }
  };

  const closeProfile = () => {
    setProfileModal(false);
    if (profileNext === 'leaderboard') setLeaderboardModal(true);
    setProfileNext(null);
  };

  const saveLeaderboardProfile = async () => {
    if (usernameSaving) return;
    const username = usernameInput.trim();
    if (username.length < 3) {
      setUsernameStatus('Use at least three letters, numbers, or underscores.');
      return;
    }
    setUsernameSaving(true);
    setUsernameStatus('');
    const check = await checkUsername(username);
    if (!check.valid || !check.available) {
      setUsernameStatus(check.message || 'That username is not available.');
      setUsernameSaving(false);
      return;
    }
    const saved = await registerLeaderboardProfile(username, selectedEmoji);
    setUsernameSaving(false);
    if (!saved) {
      setUsernameStatus('Could not save your username. Please try again.');
      return;
    }
    setRoomName(username.toLowerCase());
    setProfileModal(false);
  };

  const ensureLeaderboardProfile = (next: 'friends' | 'leaderboard' | null = null) => {
    if (leaderboardProfile) return true;
    setProfileNext(next);
    setUsernameStatus('');
    setUsernameInput(roomName.trim().replace(/\s+/g, '_').toLowerCase());
    setProfileModal(true);
    return false;
  };

  useEffect(() => {
    if (!leaderboardProfile || !profileNext || profileModal) return;
    const target = profileNext;
    setProfileNext(null);
    if (target === 'friends') {
      setFriendsModal(true);
      void loadFriendsPanel();
    } else {
      setLeaderboardModal(true);
      void refreshLeaderboard(leaderboardTab, leaderboardPeriod);
    }
  }, [leaderboardProfile, profileNext, profileModal]);

  const openFriends = async () => {
    if (!leaderboardProfile && !ensureLeaderboardProfile('friends')) return;
    setFriendsModal(true);
    await loadFriendsPanel();
  };

  function playFeedback(kind: 'key' | 'delete' | 'submit' | 'win', vibrate = true) {
    if (settings.sound && Platform.OS === 'web' && typeof window !== 'undefined') {
      try {
        const AudioContextCtor = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextCtor) {
          const ctx = new AudioContextCtor();
          const oscillator = ctx.createOscillator();
          const gain = ctx.createGain();
          const duration = kind === 'win' ? 0.22 : 0.055;
          oscillator.frequency.value = kind === 'win' ? 740 : kind === 'submit' ? 420 : 260;
          oscillator.type = 'sine';
          gain.gain.value = kind === 'win' ? 0.06 : 0.035;
          oscillator.connect(gain);
          gain.connect(ctx.destination);
          oscillator.start();
          oscillator.stop(ctx.currentTime + duration);
          setTimeout(() => ctx.close?.(), (duration + 0.05) * 1000);
        }
      } catch {
        // Sound is a preference, so failures should stay invisible.
      }
    }

    if (!vibrate || !settings.vibration) return;
    if (Platform.OS === 'web') {
      navigator?.vibrate?.(kind === 'submit' ? 24 : 10);
      return;
    }
    void Haptics.impactAsync(kind === 'submit' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light);
  }

  const handleLetterPress = (letter: string) => {
    playFeedback('key');
    addLetter(letter);
  };

  const handleDeletePress = () => {
    playFeedback('delete');
    removeLetter();
  };

  const handleSubmitPress = () => {
    playFeedback('submit');
    void submitGuess();
  };

  const getInviteLink = () => {
    if (!roomId) return '';
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      return `${window.location.origin}${window.location.pathname}?room=${encodeURIComponent(roomId)}`;
    }
    return `Room code: ${roomId}`;
  };

  const copyRoom = async (kind: 'code' | 'link') => {
    if (!roomId) return;
    const value = kind === 'code' ? roomId : getInviteLink();
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
        await navigator.clipboard.writeText(value);
        setInviteFeedback(kind === 'code' ? 'Room code copied.' : 'Invite link copied.');
      } else {
        await Share.share({ title: 'Wordle Unlimited Party', message: value });
      }
    } catch {
      setInviteFeedback('Could not copy. You can share or select the displayed code.');
    }
  };

  const shareRoom = async () => {
    if (!roomId) return;
    trackEvent('Room Invite Shared', { room_id: roomId });
    const inviteLink = getInviteLink();
    const message = `Join my Wordle Unlimited party room ${roomId}: ${inviteLink}`;
    try {
      if (Platform.OS === 'web' && typeof navigator !== 'undefined') {
        if (navigator.share) await navigator.share({ title: 'Wordle Unlimited Party', text: `Join room ${roomId}`, url: inviteLink });
        else await copyRoom('link');
      } else {
        await Share.share({ title: 'Wordle Unlimited Party', message });
      }
    } catch (error) {
      if ((error as { name?: string })?.name !== 'AbortError') {
        setInviteFeedback('Sharing did not open. You can copy the invite instead.');
      }
    }
  };

  const chooseMode = (mode: PlayMode) => {
    trackEvent('Mode Selected', { mode });
    setStartNotice('');
    setSelectedMode(mode);
    if (mode === 'solo') setView('difficulty');
    else { setPartyEntry(joinCode ? 'join' : 'create'); setView('party'); }
  };

  const chooseDailyMode = async () => {
    if (gameRequest) return;
    trackEvent('Mode Selected', { mode: 'daily' });
    if (roomId) leaveRoom();
    setGameRequest('daily');
    setStartNotice('');
    try {
      const status = await startDailyGame();
      if (status !== 'started') {
        setStartNotice(status === 'played' ? 'You’ve played today’s word. Come back tomorrow or play unlimited.' : 'The daily word couldn’t load. Check your connection and retry.');
        return;
      }
      setSelectedMode('solo');
      setView('solo');
    } finally {
      setGameRequest(null);
    }
  };

  const startSelectedDifficulty = async (nextDifficulty = settings.defaultDifficulty) => {
    if (gameRequest) return;
    setGameRequest('solo');
    setStartNotice('');
    try {
      if (selectedMode === 'solo' && roomId) leaveRoom();
      const started = await startGame(DIFF_META[nextDifficulty] ? nextDifficulty : 'easy');
      if (started) setView(selectedMode === 'solo' ? 'solo' : 'party');
      else setStartNotice('The puzzle couldn’t load. Check your connection and retry.');
    } finally {
      setGameRequest(null);
    }
  };

  const createParty = async () => {
    const displayName = leaderboardProfile?.username || roomName;
    if (!displayName.trim()) {
      setNameError('Enter your name to continue');
      return;
    }
    if (partyRequest) return;
    setNameError('');
    setRecentWarning('');
    setInviteFeedback('');
    setPartyRequest('create');
    try {
      const created = await createRoom(DIFF_META[settings.defaultDifficulty] ? settings.defaultDifficulty : 'easy', displayName, leaderboardProfile?.emoji || selectedEmoji);
      if (created) setView('roomCreated');
      else setRecentWarning('Could not create a party. Check your connection and try again.');
    } finally {
      setPartyRequest(null);
    }
  };

  const joinParty = async () => {
    const displayName = leaderboardProfile?.username || roomName;
    if (!displayName.trim()) {
      setNameError('Enter your name to continue');
      return;
    }
    if (partyRequest) return;
    setNameError('');
    setRecentWarning('');
    setInviteFeedback('');
    const targetCode = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(targetCode)) {
      setRecentWarning('Enter the six-character room code.');
      return;
    }
    setPartyRequest('join');
    try {
      const joined = await joinRoom(targetCode, displayName, leaderboardProfile?.emoji || selectedEmoji);
      if (joined) {
        void saveRecentRoom(targetCode, displayName);
        setView('party');
      } else {
        setRecentWarning('Could not join. Check the code or ask your host whether the room is still open.');
      }
    } finally {
      setPartyRequest(null);
    }
  };

  const acceptPartyInvite = async (inviteId: string, inviteRoomId: string) => {
    if (!leaderboardProfile || inviteJoining) return;
    setInviteJoining(true);
    try {
      const accepted = await respondPartyInvite(inviteId, true);
      if (!accepted) return;
      const joined = await joinRoom(inviteRoomId, leaderboardProfile.username, leaderboardProfile.emoji || selectedEmoji);
      if (joined) {
        setSelectedMode('party');
        switchBoard('shared');
        setView('party');
        setFriendsModal(false);
      }
    } finally {
      setInviteJoining(false);
    }
  };

  const sendInviteToFriend = async (friendUserId: string) => {
    if (pendingInviteUserId === friendUserId) return;
    setOpenFriendMenuId(null);
    setPendingInviteUserId(friendUserId);
    setPendingInviteStartedAt(Date.now());
    const sent = await inviteFriendToRoom(friendUserId);
    if (sent) {
      setSelectedMode('party');
      setView('party');
      setFriendsModal(false);
      setTimeout(() => setPendingInviteUserId(current => current === friendUserId ? null : current), 30000);
    } else {
      setPendingInviteUserId(null);
    }
  };

  const startWordMasterChallenge = async () => {
    const cleanWord = challengeWord.trim().toUpperCase();
    if (challengeStarting) return;
    if (!/^[A-Z]{5}$/.test(cleanWord)) {
      setChallengeError('Enter a valid five-letter word.');
      return;
    }
    setChallengeStarting(true);
    try {
      const started = await createWordChallenge(cleanWord);
      if (started) {
        setChallengeSetupOpen(false);
        setChallengeWord('');
        setChallengeError('');
      } else {
        setChallengeError('Could not start. Check that the word is valid and a friend is in the room.');
      }
    } finally {
      setChallengeStarting(false);
    }
  };

  const switchBoard = (board: ActiveBoard) => {
    if (activeBoard !== board) setActiveBoard(board);
  };

  const changeDifficulty = async (nextDifficulty: string) => {
    setDiffModal(false);
    if (roomId) {
      await changeRoomDifficulty(nextDifficulty);
      setView('party');
      return;
    }
    await startGame(nextDifficulty);
  };

  const roomSubtitle = roomId
    ? `${activeMeta.label} - ${roomPlayers.length || 1}/${maxRoomPlayers} players`
    : 'Create or join a room';
  const selectedProfileFriend = publicProfile
    ? friendsState?.friends.find(friend => friend.user_id === publicProfile.player.user_id)
    : null;

  const goBack = () => {
    if (view === 'splash') return;
    if (view === 'mode') return;
    else if (view === 'difficulty') setView('mode');
    else if (view === 'roomCreated') {
      if (roomId) leaveRoom();
      setView('party');
    }
    else if (view === 'solo') setView('difficulty');
    else if (view === 'party' && !roomId) setView('mode');
    else if (view === 'party' && roomId) {
      leaveRoom();
      setView('mode');
    }
    else setView('mode');
  };

  const renderHeroBrand = () => (
    <View style={styles.brandBlock}>
      <View style={styles.logoMark}><Text style={styles.logoMarkText}>W</Text></View>
      <Text style={styles.brand}>WORDLE <Text style={styles.brandAccent}>UNLIMITED</Text></Text>
      <Text style={styles.homeSubtitle}>Premium Multiplayer Word Game</Text>
      <View style={styles.pillRow}>
        {featureLine.map(item => <Text key={item} style={styles.featurePill}>{item}</Text>)}
      </View>
    </View>
  );

  const renderTopBar = (title: string, subtitle?: string, roomActions = false) => {
    const playing = view === 'solo' || (view === 'party' && !!roomId);
    const tool = (label: string, glyph: string, onPress: () => void) => (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        style={[gameStyles.tool, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
        <Text style={[gameStyles.toolText, { color: gameTone.ink }]}>{glyph}</Text>
      </Pressable>
    );
    return (
      <View style={gameStyles.headRow}>
        {tool(roomActions ? 'Leave room' : 'Go back', '‹', roomActions ? () => setRoomModal(true) : goBack)}
        <View style={gameStyles.flex}>
          <Text accessibilityRole="header" numberOfLines={1} style={[gameStyles.title, { color: gameTone.ink }]}>{title}</Text>
          {!!subtitle && <Text numberOfLines={1} style={[gameStyles.small, { color: gameTone.muted }]}>{subtitle}</Text>}
        </View>
        <View style={gameStyles.headerControls}>
          {roomActions && tool('Room details', 'ⓘ', () => { setInviteFeedback(''); setRoomModal(true); })}
          {playing && !dailyDate && tool('Difficulty', activeMeta.mark, () => setDiffModal(true))}
          {isWide && playing && tool('Leaderboard', '🏆', () => openLeaderboard('overall'))}
          {tool('How to play', '?', () => setHelpModal(true))}
          {tool('Settings', '⋯', () => { trackEvent('Settings Opened'); setSettingsModal(true); })}
        </View>
      </View>
    );
  };

  const renderDifficultyOptions = (onPick: (key: string) => void, inGame = false) => (
    <View style={gameStyles.stack}>
      {Object.entries(DIFF_META).map(([key, meta]) => {
        const isDefault = key === settings.defaultDifficulty;
        const current = inGame && key === difficulty;
        return (
          <Pressable key={key} disabled={!!gameRequest} accessibilityRole="button" accessibilityState={{ disabled: !!gameRequest, selected: current }}
            accessibilityLabel={`${meta.label}, ${meta.guesses}${current ? ', current' : isDefault ? ', default' : ''}`}
            onPress={() => onPick(key)}
            style={[gameStyles.option, { backgroundColor: current ? gameTone.softMint : gameTone.panel, borderColor: current ? gameTone.mint : gameTone.border }, !!gameRequest && gameStyles.dimmed]}>
            <View style={[gameStyles.optionMark, { backgroundColor: gameTone.secondary }]}>
              <Text style={[gameStyles.optionMarkText, { color: gameTone.ink }]}>{meta.mark}</Text>
            </View>
            <View style={gameStyles.flex}>
              <Text style={[gameStyles.title, { color: gameTone.ink }]}>{meta.label}</Text>
              <Text style={[gameStyles.small, { color: gameTone.muted }]}>{meta.desc} · {meta.guesses}</Text>
            </View>
            {current || isDefault ? <GameTag tone={gameTone}>{current ? 'Current' : 'Default'}</GameTag> :
              <Text style={[gameStyles.toolText, { color: gameTone.muted }]}>›</Text>}
          </Pressable>
        );
      })}
    </View>
  );

  const renderPartyActions = () => {
    if (!roomId) return null;
    const canShare = activeBoard === 'individual' && gameStatus === 'playing';
    return (
      <View style={gameStyles.stack}>
        <View style={gameStyles.row}>
          <GameButton tone={gameTone} flexible onPress={() => setChatModal(true)}>{hasUnreadChat ? 'Chat · unread' : 'Chat'}</GameButton>
          <GameButton tone={gameTone} flexible onPress={() => {
            setChallengeError('');
            setChallengeSetupOpen(true);
            if (wordChallenge) switchBoard('challenge');
          }}>Word Master</GameButton>
          {canShare && <GameButton tone={gameTone} flexible onPress={requestShareBoard}>Share board</GameButton>}
          {livekit?.configured && <VoiceControls livekit={livekit} compact enabled={settings.voiceChat} />}
        </View>
        {!!latestChat && chatPopupVisible && (
          <Pressable accessibilityRole="button" accessibilityLabel="Open latest room message" style={[gameStyles.option, { minHeight: 39, backgroundColor: gameTone.secondary, borderColor: gameTone.border }]} onPress={() => setChatModal(true)}>
            <Text style={[gameStyles.small, { color: gameTone.ink }]} numberOfLines={1}>{latestChat.player_name}: {latestChat.text}</Text>
          </Pressable>
        )}
      </View>
    );
  };

  const renderWordChallengeProgress = () => {
    if (!roomId || !wordChallenge) return null;
    return (
      <View style={[styles.challengeProgressPanel, themed.panel]}>
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.challengeProgressList}>
          {wordChallenge.progress.map(item => (
            <View key={item.player_id} style={[styles.challengeChip, item.player_id === playerId && styles.challengeChipMine]}>
              <Text style={styles.challengeChipEmoji}>{item.player_emoji}</Text>
              <View style={styles.challengeChipBody}>
                <Text style={styles.challengeChipName} numberOfLines={1}>{item.player_name}</Text>
                <Text style={styles.challengeChipMeta}>{item.won ? `Solved in ${item.guesses}` : item.game_over ? 'Finished' : `${item.guesses}/${maxGuesses}`}</Text>
              </View>
              <View style={styles.challengeMiniGrid}>
                {Array.from({ length: maxGuesses }).map((_, index) => (
                  <View key={index} style={[styles.challengeMiniRow, index < item.guesses && styles.challengeMiniRowFilled, item.won && index === item.guesses - 1 && styles.challengeMiniRowWon]} />
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderChallengeWordPrompt = () => (
    <View style={[gameStyles.hero, { width: '100%', maxWidth: 460, backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
      <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Party challenge</Text>
      <Text accessibilityRole="header" style={[gameStyles.title, { color: gameTone.ink }]}>Be the Word Master</Text>
      <Text style={[gameStyles.body, { color: gameTone.muted }]}>
        {wordChallenge ? `${wordChallenge.chooser_name} picked a word for you. Choose a five-letter word for them.` : 'Pick a five-letter word for your friends. They race to solve it on their own boards.'}
      </Text>
      <TextInput
        value={challengeWord}
        onChangeText={(text) => { setChallengeWord(text.toUpperCase().replace(/[^A-Z]/g, '').slice(0, 5)); setChallengeError(''); }}
        maxLength={5} accessibilityLabel="Your five-letter challenge word" autoCapitalize="characters" autoCorrect={false}
        placeholder="CRANE" placeholderTextColor={gameTone.muted} secureTextEntry
        returnKeyType="go" onSubmitEditing={() => { void startWordMasterChallenge(); }}
        style={[gameStyles.formField, gameStyles.codeInput, { flex: 0, backgroundColor: gameTone.secondary, color: gameTone.ink, borderColor: gameTone.border }]}
      />
      {!!challengeError && <Text accessibilityRole="alert" style={[gameStyles.small, { color: gameTone.danger }]}>{challengeError}</Text>}
      <View style={gameStyles.row}>
        <GameButton tone={gameTone} flexible onPress={() => { setChallengeSetupOpen(false); setChallengeError(''); if (!wordChallenge) switchBoard('shared'); }}>Cancel</GameButton>
        <GameButton tone={gameTone} flexible kind="primary" disabled={challengeStarting || challengeWord.length !== 5} busy={challengeStarting} onPress={startWordMasterChallenge}>{challengeStarting ? 'Starting…' : 'Start challenge'}</GameButton>
      </View>
    </View>
  );

  const revealHint = async () => {
    if (hintPending || hintsUsed >= 2) return;
    setHintPending(true);
    try { await getHint(hintsUsed + 1); }
    finally { setHintPending(false); }
  };

  const nextPuzzle = async (mode: 'solo' | 'shared' | 'individual') => {
    if (nextPuzzleInFlight.current) return;
    nextPuzzleInFlight.current = true;
    setResultPending(true);
    setGameTransitionError('');
    try {
      if (mode === 'shared') await createSharedGame();
      else if (mode === 'individual') await createIndividualGame();
      else if (await startGame(dailyDate ? settings.defaultDifficulty : difficulty)) closeResult();
      else setGameTransitionError('Could not start a new puzzle. Try again.');
    } catch {
      setGameTransitionError('Could not start a new puzzle. Try again.');
    } finally {
      nextPuzzleInFlight.current = false;
      setResultPending(false);
    }
  };

  const renderBoard = () => (
    <View style={gameStyles.gameSurface}>
      <View style={styles.toastSlot} accessibilityLiveRegion="polite">{toast ? <ToastBanner message={toast.message} type={toast.type} /> : null}</View>
      {roomId && challengeSetupOpen && (!wordChallenge || (roomPlayers.length === 2 && wordChallenge.chooser_player_id !== playerId)) ? (
        <View style={styles.challengeCenter}>{renderChallengeWordPrompt()}</View>
      ) : activeBoard === 'challenge' && wordChallenge && !sessionId ? (
        <View style={styles.challengeCenter}>
          {renderWordChallengeProgress()}
          <Text style={[styles.challengeSetupText, themed.mutedText]}>
            {roomPlayers.length === 2 ? 'Waiting for your friend to choose your word.' : 'You are the chooser. Track everyone here.'}
          </Text>
        </View>
      ) : !sessionId ? (
        <View style={styles.boardLoading}>
          {toast?.type === 'error' ? (
            <TouchableOpacity accessibilityRole="button" style={[styles.outlineBtn, themed.iconBtn]} onPress={() => setView(roomId ? 'party' : 'mode')}>
              <Text style={[styles.outlineText, themed.bodyText]}>Back to play</Text>
            </TouchableOpacity>
          ) : (
            <>
              <ActivityIndicator size="small" color="#16C75A" />
              <Text style={[styles.boardLoadingText, themed.mutedText]}>Preparing puzzle…</Text>
            </>
          )}
        </View>
      ) : (
        <>
      {gameStatus === 'playing' ? (
        <View style={gameStyles.statusRow}>
          <View style={gameStyles.stack}>
            <Text style={[gameStyles.statusText, { color: gameTone.ink }]}>Guess {Math.min(guesses.length + 1, maxGuesses)} of {maxGuesses}</Text>
            <View aria-hidden style={gameStyles.progress}>
              {Array.from({ length: maxGuesses }, (_, i) => (
                <View key={i} style={[gameStyles.progressDot, { backgroundColor: i < guesses.length ? gameTone.mint : gameTone.border }]} />
              ))}
            </View>
          </View>
          <View style={gameStyles.row}>
            {!!hints.length && <Pressable accessibilityRole="button" onPress={() => setHintModal(true)} style={[gameStyles.tool, { borderColor: gameTone.border, backgroundColor: gameTone.secondary }]}><Text style={[gameStyles.statusText, { color: gameTone.ink }]}>Clues ({hints.length})</Text></Pressable>}
            <Pressable accessibilityRole="button" accessibilityState={{ disabled: hintPending || hintsUsed >= 2, busy: hintPending }}
              disabled={hintPending || hintsUsed >= 2} onPress={revealHint}
              style={[gameStyles.tool, { borderColor: gameTone.border, backgroundColor: gameTone.softWarn }, (hintPending || hintsUsed >= 2) && gameStyles.dimmed]}>
              <Text style={[gameStyles.statusText, { color: gameTone.warn }]}>{hintPending ? 'Revealing…' : hintsUsed < 2 ? `Reveal hint · ${2 - hintsUsed} left` : 'No hints left'}</Text>
            </Pressable>
          </View>
        </View>
      ) : (
        <View style={gameStyles.statusRow}>
          <Text style={[gameStyles.statusText, { color: gameTone.ink }]}>{gameStatus === 'won' ? 'Puzzle solved' : 'Puzzle complete'}</Text>
          <GameButton tone={gameTone} onPress={openResult}>View result</GameButton>
        </View>
      )}
      {roomId && (
        <View style={[styles.segment, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
          {([['shared', 'Together'], ['individual', 'My board'], ...(wordChallenge ? [['challenge', 'Word Master']] : [])] as [ActiveBoard, string][]).map(([board, label]) => {
            const selected = activeBoard === board;
            return (
              <Pressable key={board} accessibilityRole="button" accessibilityState={{ selected }}
                style={[styles.segmentBtn, { minHeight: 34, backgroundColor: selected ? gameTone.mint : gameTone.panel }]}
                onPress={() => { setChallengeSetupOpen(false); switchBoard(board); }}>
                <Text style={[gameStyles.statusText, { color: selected ? gameTone.mintInk : gameTone.muted }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      {hasShareForMe && (
        <View style={styles.prompt}>
          <Text style={styles.promptText}>{shareRequest?.from_player_name} wants to share a board.</Text>
          <View style={styles.promptRow}>
            <TouchableOpacity style={styles.acceptBtn} onPress={() => respondToShareRequest(true)}><Text style={styles.btnText}>Accept</Text></TouchableOpacity>
            <TouchableOpacity style={styles.ghostBtn} onPress={() => respondToShareRequest(false)}><Text style={styles.ghostText}>Decline</Text></TouchableOpacity>
          </View>
        </View>
      )}
      {shareFromMe && <View style={styles.prompt}><Text style={styles.promptText}>Waiting for a friend to accept your board.</Text></View>}
      <View
        style={styles.gridWrap}
        onLayout={(event) => {
          const { width: nextWidth, height: nextHeight } = event.nativeEvent.layout;
          setGridSize(prev => prev.width === nextWidth && prev.height === nextHeight ? prev : { width: nextWidth, height: nextHeight });
        }}
      >
        {roomId && typingPlayerName && (
          <Animated.View entering={FadeIn.duration(160)} exiting={FadeOut.duration(160)} style={styles.liveCursor}>
            <Text style={styles.liveCursorEmoji}>{typingPlayerEmoji || '🙂'}</Text>
            <Text style={styles.liveCursorText}>{typingPlayerName}</Text>
          </Animated.View>
        )}
        <View style={styles.challengeBoardRow}>
          <WordGrid
            light={settings.theme === 'light'}
            guesses={guesses}
            results={results}
            currentGuess={currentGuess}
            wordLength={wordLength}
            invalidShake={invalidShake}
            lastSubmittedRow={lastSubmittedRow}
            maxGuesses={maxGuesses}
            maxWidth={activeBoard === 'challenge' && wordChallenge ? Math.max(gridSize.width - 86, 180) : gridSize.width}
            maxHeight={gridSize.height}
          />
          {activeBoard === 'challenge' && renderWordChallengeProgress()}
        </View>
      </View>
      {gameStatus === 'playing' && <Keyboard light={settings.theme === 'light'} onKeyPress={handleLetterPress} onEnter={handleSubmitPress} onDelete={handleDeletePress} letterStates={letterStates} />}
      {roomId && <Text accessibilityLiveRegion="polite" style={[styles.typingLine, { color: gameTone.muted }]}>{typingPlayerName ? `${typingPlayerName} is typing...` : activeBoard === 'challenge' ? 'Word Master board' : activeBoard === 'shared' ? 'Shared board ready' : 'Your private board'}</Text>}
        </>
      )}
    </View>
  );

  return (
    <SafeAreaView style={[styles.container, themed.root, view === 'mode' && settings.theme === 'dark' && styles.lobbyFrame]}>
      <View style={[styles.appFrame, themed.root, isWide && styles.appFrameWide, view === 'mode' && settings.theme === 'dark' && styles.lobbyFrame, view === 'mode' && isWide && styles.appFrameHomeWide]}>
        {view === 'splash' && (
          <View style={[styles.screen, themed.root]}>
            <View style={styles.splashBody}>
              {renderHeroBrand()}
              <View style={styles.splashActions}>
                <TouchableOpacity style={styles.primaryBtn} onPress={() => setView('mode')}><Text style={styles.primaryText}>Get Started</Text></TouchableOpacity>
                <TouchableOpacity style={[styles.outlineBtn, themed.iconBtn]} onPress={() => setHelpModal(true)}><Text style={[styles.outlineText, themed.bodyText]}>How to Play</Text></TouchableOpacity>
              </View>
            </View>
          </View>
        )}

        {view === 'mode' && (
          <ScrollView contentContainerStyle={[styles.homeScroll, !isWide && styles.homeScrollMobile]} showsVerticalScrollIndicator={false}>
            {!!startNotice && <Text accessibilityLiveRegion="polite" style={[gameStyles.small, { backgroundColor: gameTone.softWarn, color: gameTone.warn, padding: 10, marginBottom: 7, alignSelf: 'center', borderRadius: 10 }]}>{startNotice}</Text>}
            <PlayLobby
              wide={isWide}
              light={settings.theme === 'light'}
              dailyStreak={dailyStreak}
              dailyPending={gameRequest === 'daily'}
              onSolo={() => chooseMode('solo')}
              onDaily={chooseDailyMode}
              onParty={() => chooseMode('party')}
              onFriends={openFriends}
              onRanks={() => openLeaderboard('overall')}
              onHelp={() => setHelpModal(true)}
              onSettings={() => { trackEvent('Settings Opened'); setSettingsModal(true); }}
            />
          </ScrollView>
        )}

        {view === 'difficulty' && (
          <ScrollView contentContainerStyle={gameStyles.flow} showsVerticalScrollIndicator={false}>
            {renderTopBar('Solo play', 'Unlimited puzzles')}
            <View style={[gameStyles.hero, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
              <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Play at your pace</Text>
              <Text accessibilityRole="header" style={[gameStyles.heading, { color: gameTone.ink }]}>Choose your challenge</Text>
              <Text style={[gameStyles.body, { color: gameTone.muted }]}>Start with your default or try a stricter set of clues.</Text>
              <GameButton tone={gameTone} kind="primary" onPress={() => startSelectedDifficulty()} disabled={!!gameRequest} busy={gameRequest === 'solo'}>
                {gameRequest === 'solo' ? 'Preparing puzzle…' : `Play ${(DIFF_META[settings.defaultDifficulty] ?? DIFF_META.easy).label}`}
              </GameButton>
            </View>
            {!!startNotice && <Text accessibilityRole="alert" style={[gameStyles.small, { color: gameTone.danger }]}>{startNotice}</Text>}
            {renderDifficultyOptions(key => { void startSelectedDifficulty(key); })}
          </ScrollView>
        )}

        {view === 'party' && !roomId && (
          <ScrollView style={gameStyles.flex} contentContainerStyle={gameStyles.flow} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
            {renderTopBar('Party lobby', 'Private rooms for friends')}
            <View style={[gameStyles.hero, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
              <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Play together</Text>
              <Text accessibilityRole="header" style={[gameStyles.heading, { color: gameTone.ink }]}>Gather your group.</Text>
              <Text style={[gameStyles.body, { color: gameTone.muted }]}>Solve together, race on individual boards, or choose a word for a friend.</Text>
              <View style={gameStyles.row}>
                {(['create', 'join'] as const).map(tab => (
                  <Pressable key={tab} accessibilityRole="button" accessibilityState={{ selected: partyEntry === tab, disabled: !!partyRequest }} disabled={!!partyRequest}
                    onPress={() => { setPartyEntry(tab); setRecentWarning(''); }}
                    style={[gameStyles.button, gameStyles.flexButton, { backgroundColor: partyEntry === tab ? gameTone.mint : gameTone.secondary, borderColor: gameTone.border }]}>
                    <Text style={[gameStyles.buttonText, { color: partyEntry === tab ? gameTone.mintInk : gameTone.ink }]}>{tab === 'create' ? 'Create a room' : 'Join by code'}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
            <View style={[gameStyles.hero, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
              <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Your player</Text>
              <View style={gameStyles.row}>
                {leaderboardProfile ? (
                  <View style={gameStyles.flex}><Text style={[gameStyles.title, { color: gameTone.ink }]}>{leaderboardProfile.emoji || selectedEmoji} {leaderboardProfile.username}</Text></View>
                ) : (
                  <>
                    <TextInput value={roomName} onChangeText={value => { setRoomName(value); setNameError(''); }}
                      placeholder="Your display name" accessibilityLabel="Player name" placeholderTextColor={gameTone.muted}
                      autoCorrect={false} maxLength={32} style={[gameStyles.formField, gameStyles.flex, { backgroundColor: gameTone.secondary, borderColor: gameTone.border, color: gameTone.ink }]} />
                    <GameButton tone={gameTone} onPress={() => setEmojiModal(true)}>{selectedEmoji} Emoji</GameButton>
                  </>
                )}
              </View>
              {!!nameError && <Text accessibilityRole="alert" style={[gameStyles.small, { color: gameTone.danger }]}>{nameError}</Text>}
              {partyEntry === 'create' ? (
                <>
                  <Text style={[gameStyles.small, { color: gameTone.muted }]}>Room difficulty: {(DIFF_META[settings.defaultDifficulty] ?? DIFF_META.easy).label}. You can change it once the room opens.</Text>
                  <GameButton tone={gameTone} kind="primary" disabled={!!partyRequest} busy={partyRequest === 'create'} onPress={createParty}>
                    {partyRequest === 'create' ? 'Creating…' : 'Create party'}
                  </GameButton>
                </>
              ) : (
                <>
                  <Text style={[gameStyles.small, { color: gameTone.muted }]}>Use the six-character code from your host.</Text>
                  <View style={gameStyles.row}>
                    <TextInput value={joinCode}
                      onChangeText={value => { setJoinCode(value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6)); setRecentWarning(''); }}
                      accessibilityLabel="Room code" returnKeyType="go" onSubmitEditing={() => { void joinParty(); }}
                      placeholder="ABC123" placeholderTextColor={gameTone.muted} autoCapitalize="characters" autoCorrect={false}
                      style={[gameStyles.formField, gameStyles.codeInput, { backgroundColor: gameTone.secondary, borderColor: gameTone.border, color: gameTone.ink }]} />
                    <GameButton tone={gameTone} kind="primary" disabled={!!partyRequest} busy={partyRequest === 'join'} onPress={joinParty}>
                      {partyRequest === 'join' ? 'Joining…' : 'Join room'}
                    </GameButton>
                  </View>
                </>
              )}
              {!!recentWarning && <Text accessibilityRole="alert" style={[gameStyles.small, { color: gameTone.danger }]}>{recentWarning}</Text>}
            </View>
            {partyEntry === 'join' && !!recentRooms.length && (
              <View style={gameStyles.stack}>
                <Text accessibilityRole="header" style={[gameStyles.title, { color: gameTone.ink }]}>Recent rooms</Text>
                {recentRooms.map(room => (
                  <Pressable key={room.roomId} accessibilityRole="button" accessibilityLabel={`Use recent room ${room.roomId}`} style={[gameStyles.option, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]} onPress={() => chooseRecentRoom(room)}>
                    <Text style={[gameStyles.title, gameStyles.flex, { color: gameTone.ink }]}>{room.roomId}</Text>
                    <Text style={[gameStyles.small, { color: gameTone.muted }]}>Use code ›</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </ScrollView>
        )}

        {view === 'roomCreated' && roomId && (
          <ScrollView contentContainerStyle={gameStyles.flow} showsVerticalScrollIndicator={false}>
            {renderTopBar('Your room', 'Invite players or start right away')}
            <View style={[gameStyles.hero, { backgroundColor: gameTone.panel, borderColor: gameTone.border }]}>
              <GameTag tone={gameTone}>ROOM OPEN</GameTag>
              <Text accessibilityRole="header" style={[gameStyles.heading, { color: gameTone.ink }]}>You’re hosting.</Text>
              <Text style={[gameStyles.body, { color: gameTone.muted }]}>Give friends this code or send them the link. They can join after you start.</Text>
              <View style={[gameStyles.inviteBox, { backgroundColor: gameTone.secondary, borderColor: gameTone.border }]}>
                <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Room code</Text>
                <Text selectable style={[gameStyles.code, { color: gameTone.ink }]}>{roomId}</Text>
                <View style={gameStyles.row}>
                  <GameButton tone={gameTone} flexible onPress={() => copyRoom('code')}>{Platform.OS === 'web' ? 'Copy code' : 'Share code'}</GameButton>
                  <GameButton tone={gameTone} flexible onPress={shareRoom}>Share link</GameButton>
                </View>
                {!!inviteFeedback && <Text accessibilityLiveRegion="polite" style={[gameStyles.small, { color: gameTone.ink }]}>{inviteFeedback}</Text>}
              </View>
              <GameButton tone={gameTone} kind="primary" onPress={() => setView('party')}>Open game board</GameButton>
            </View>
          </ScrollView>
        )}

        {view === 'solo' && (
          <View style={gameStyles.gameWorkspace}>
            {renderTopBar(dailyDate ? 'Daily word' : 'Solo game', dailyDate ? `Daily challenge · ${dailyDate}` : activeMeta.label)}
            {renderBoard()}
          </View>
        )}

        {view === 'party' && roomId && (
          <View style={gameStyles.gameWorkspace}>
            {renderTopBar(`Room ${roomId}`, roomSubtitle, true)}
            {renderPartyActions()}
            {!!roomPlayers.length && (
              <ScrollView horizontal style={{ flexGrow: 0 }} contentContainerStyle={gameStyles.playerRail} showsHorizontalScrollIndicator={false}>
                {roomPlayers.map((player, index) => (
                  <View key={player.player_id} accessible accessibilityLabel={`${player.player_name}${index === 0 ? ', host' : ''}${player.player_id === playerId ? ', you' : ''}`}
                    style={[gameStyles.player, { minHeight: isShort ? 33 : 37, backgroundColor: player.player_id === playerId ? gameTone.softMint : gameTone.panel, borderColor: gameTone.border }]}>
                    <Text style={gameStyles.avatar}>{player.player_emoji || '🙂'}</Text>
                    <Text numberOfLines={1} style={[gameStyles.small, { color: gameTone.ink, maxWidth: 88 }]}>{player.player_id === playerId ? 'You' : player.player_name}</Text>
                  </View>
                ))}
              </ScrollView>
            )}
            {renderBoard()}
          </View>
        )}
      </View>

      <GameSheet visible={diffModal} onClose={() => setDiffModal(false)} tone={gameTone} eyebrow="Puzzle setup" title="Change difficulty">
        <Text style={[gameStyles.body, { color: gameTone.muted }]}>{roomId ? 'This sets the next puzzle difficulty for the room.' : 'Changing difficulty starts a new puzzle.'}</Text>
        {renderDifficultyOptions(key => { if (key === difficulty) setDiffModal(false); else void changeDifficulty(key); }, true)}
      </GameSheet>

      <GameSheet visible={roomModal} onClose={() => setRoomModal(false)} tone={gameTone} eyebrow="Private party" title="Room details">
        <View style={[gameStyles.inviteBox, { backgroundColor: gameTone.secondary, borderColor: gameTone.border }]}>
          <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>Invite code</Text>
          <Text selectable style={[gameStyles.code, { color: gameTone.ink }]}>{roomId}</Text>
          <View style={gameStyles.row}>
            <GameButton tone={gameTone} flexible onPress={() => copyRoom('link')}>{Platform.OS === 'web' ? 'Copy link' : 'Share code'}</GameButton>
            <GameButton tone={gameTone} flexible kind="primary" onPress={shareRoom}>Share invite</GameButton>
          </View>
          {!!inviteFeedback && <Text accessibilityLiveRegion="polite" style={[gameStyles.small, { color: gameTone.ink }]}>{inviteFeedback}</Text>}
        </View>
        <View style={gameStyles.row}>
          <Text style={[gameStyles.title, gameStyles.flex, { color: gameTone.ink }]}>{roomPlayers.length || 1}/{maxRoomPlayers} players</Text>
          <GameTag tone={gameTone}>{activeMeta.label}</GameTag>
        </View>
        <View style={gameStyles.stack}>
          {roomPlayers.map((player, index) => (
            <View style={[gameStyles.player, { backgroundColor: gameTone.secondary, borderColor: gameTone.border }]} key={player.player_id}>
              <Text style={gameStyles.avatar}>{player.player_emoji || '🙂'}</Text>
              <Text style={[gameStyles.small, gameStyles.flex, { color: gameTone.ink }]}>{player.player_name}{player.player_id === playerId ? ' (you)' : ''}</Text>
              {index === 0 && <GameTag tone={gameTone}>Host</GameTag>}
            </View>
          ))}
        </View>
        <GameButton tone={gameTone} onPress={() => { setRoomModal(false); void openFriends(); }}>Open friends</GameButton>
        <GameButton tone={gameTone} kind="danger" onPress={() => { leaveRoom(); setRoomModal(false); setView('mode'); }}>Leave room</GameButton>
      </GameSheet>

      <WordlePanel visible={friendsModal} close={() => setFriendsModal(false)}
        title="Friends" caption="Search by username, manage requests, or invite a friend to your game." section="PLAY TOGETHER" palette={palette}>
          {!!friendsState?.party_invites?.length && (
            <View style={styles.socialSection}>
              <Text style={[styles.socialSectionTitle, themed.titleText]}>Party Invites</Text>
              {friendsState.party_invites.map(invite => (
                <View key={invite.invite_id} style={[styles.socialRow, themed.card]}>
                  <Text style={styles.socialAvatar}>{invite.from_player.emoji}</Text>
                  <View style={styles.socialInfo}>
                    <Text style={[styles.socialName, themed.titleText]} numberOfLines={1}>{invite.from_player.username}</Text>
                    <Text style={[styles.socialMeta, themed.mutedText]}>Room {invite.room_id}</Text>
                  </View>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => acceptPartyInvite(invite.invite_id, invite.room_id)}><Text style={styles.acceptText}>Join</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.declineBtn} onPress={() => respondPartyInvite(invite.invite_id, false)}><Text style={styles.declineText}>No</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          {!!friendsState?.incoming_requests?.length && (
            <View style={styles.socialSection}>
              <Text style={[styles.socialSectionTitle, themed.titleText]}>Friend Requests</Text>
              {friendsState.incoming_requests.map(request => request.from_player && (
                <View key={request.request_id} style={[styles.socialRow, themed.card]}>
                  <Text style={styles.socialAvatar}>{request.from_player.emoji}</Text>
                  <View style={styles.socialInfo}>
                    <Text style={[styles.socialName, themed.titleText]} numberOfLines={1}>{request.from_player.username}</Text>
                    <Text style={[styles.socialMeta, themed.mutedText]}>wants to be friends</Text>
                  </View>
                  <TouchableOpacity style={styles.acceptBtn} onPress={() => respondFriendRequest(request.request_id, true)}><Text style={styles.acceptText}>Accept</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.declineBtn} onPress={() => respondFriendRequest(request.request_id, false)}><Text style={styles.declineText}>No</Text></TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <View style={styles.socialSection}>
            <Text style={[styles.socialSectionTitle, themed.titleText]}>Find Players</Text>
            <TextInput accessibilityLabel="Find a player by username" style={[styles.input, themed.input]} value={friendSearch} onChangeText={setFriendSearch} placeholder="Search username" placeholderTextColor={palette.muted} autoCapitalize="none" autoCorrect={false} />
            {friendSearching && <ActivityIndicator color={palette.accent} accessibilityLabel="Searching players" />}
            {!friendSearching && friendSearch.trim().length === 1 && <Text style={[az.caption, themed.mutedText]}>Enter at least two characters.</Text>}
            {!friendSearching && friendSearch.trim().length >= 2 && !friendResults.length && <Text style={[az.caption, themed.mutedText]}>No matching players.</Text>}
            {friendResults.map(player => {
              const alreadyFriend = friendsState?.friends.some(friend => friend.user_id === player.user_id);
              const alreadyRequested = friendsState?.outgoing_requests.some(request => request.to_player?.user_id === player.user_id);
              return (
                <View key={player.user_id} style={[styles.socialRow, themed.card]}>
                  <TouchableOpacity onPress={() => openPlayerProfile(player)}><Text style={styles.socialAvatar}>{player.emoji}</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.socialInfo} onPress={() => openPlayerProfile(player)}>
                    <Text style={[styles.socialName, themed.titleText]} numberOfLines={1}>{player.username}</Text>
                    <Text style={[styles.socialMeta, themed.mutedText]}>{alreadyFriend ? 'Already friends' : alreadyRequested ? 'Request sent' : 'Leaderboard player'}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity disabled={alreadyFriend || alreadyRequested} style={[styles.acceptBtn, (alreadyFriend || alreadyRequested) && styles.disabledBtn]} onPress={() => sendFriendRequest(player.user_id)}>
                    <Text style={styles.acceptText}>{alreadyFriend ? 'Added' : alreadyRequested ? 'Sent' : 'Add'}</Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>

          <View style={styles.socialSection}>
            <Text style={[styles.socialSectionTitle, themed.titleText]}>Friends List</Text>
            {friendsLoading ? <ActivityIndicator color={palette.accent} accessibilityLabel="Loading friends" /> : friendsFailed ? (
              <PanelAction label="Retry loading friends" hint="Could not reach the server" onPress={() => void loadFriendsPanel()} palette={palette} />
            ) : friendsState?.friends?.length ? friendsState.friends.map((friend: FriendPlayer) => (
              <View key={friend.user_id} style={[styles.friendRowWrap, openFriendMenuId === friend.user_id && styles.friendRowWrapOpen]}>
                <View style={[styles.socialRow, themed.card]}>
                  <TouchableOpacity onPress={() => openPlayerProfile(friend)}><Text style={styles.socialAvatar}>{friend.emoji}</Text></TouchableOpacity>
                  <TouchableOpacity style={styles.socialInfo} onPress={() => openPlayerProfile(friend)}>
                    <Text style={[styles.socialName, themed.titleText]} numberOfLines={1}>{friend.username}</Text>
                    <Text style={[styles.socialMeta, themed.mutedText]}>{friend.online ? friend.status || 'online' : 'offline'}</Text>
                  </TouchableOpacity>
                  <View style={[styles.onlineDot, friend.online ? styles.onlineDotActive : styles.onlineDotMuted]} />
                  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Actions for ${friend.username}`} style={[styles.friendDotsBtn, themed.iconBtn]} onPress={() => setOpenFriendMenuId(openFriendMenuId === friend.user_id ? null : friend.user_id)}>
                    <IconMark name="dots" color={palette.text} />
                  </TouchableOpacity>
                </View>
                {openFriendMenuId === friend.user_id && (
                  <View style={[styles.friendMenu, themed.panel]}>
                    <TouchableOpacity style={styles.friendMenuBtn} onPress={() => { setOpenFriendMenuId(null); openPlayerProfile(friend); }}><Text style={[styles.friendMenuText, themed.titleText]}>Stats</Text></TouchableOpacity>
                    <TouchableOpacity disabled={!friend.online || !(roomId || sessionId) || pendingInviteUserId === friend.user_id} style={[styles.friendMenuBtn, (!friend.online || !(roomId || sessionId) || pendingInviteUserId === friend.user_id) && styles.disabledBtn]} onPress={() => sendInviteToFriend(friend.user_id)}>
                      <Text style={[styles.friendMenuText, themed.titleText]}>{pendingInviteUserId === friend.user_id ? 'Pending' : 'Invite'}</Text>
                    </TouchableOpacity>
                    <TouchableOpacity style={[styles.friendMenuBtn, styles.friendRemoveBtn]} onPress={() => { setOpenFriendMenuId(null); removeFriend(friend.user_id); }}><Text style={styles.friendRemoveText}>Remove</Text></TouchableOpacity>
                  </View>
                )}
              </View>
            )) : (
              <Text style={[styles.emptySocialText, themed.mutedText]}>No friends yet. Search a username to add someone.</Text>
            )}
          </View>
      </WordlePanel>

      <GameSheet visible={!!pendingPartyInvite} onClose={clearPendingPartyInvite} tone={gameTone} eyebrow="Party invitation" title="You’re invited">
        {pendingPartyInvite && (
          <>
            <Text style={[gameStyles.title, { color: gameTone.ink }]}>{pendingPartyInvite.from_player.emoji} {pendingPartyInvite.from_player.username}</Text>
            <Text style={[gameStyles.body, { color: gameTone.muted }]}>Join room {pendingPartyInvite.room_id} and play together.</Text>
            <View style={gameStyles.row}>
              <GameButton tone={gameTone} flexible disabled={inviteJoining} onPress={() => { void respondPartyInvite(pendingPartyInvite.invite_id, false); clearPendingPartyInvite(); }}>Decline</GameButton>
              <GameButton tone={gameTone} flexible kind="primary" disabled={inviteJoining} busy={inviteJoining} onPress={() => acceptPartyInvite(pendingPartyInvite.invite_id, pendingPartyInvite.room_id)}>{inviteJoining ? 'Joining…' : 'Join party'}</GameButton>
            </View>
          </>
        )}
      </GameSheet>

      <WordlePanel visible={helpModal} close={() => setHelpModal(false)} title="How to play"
        section="QUICK GUIDE" caption="Six guesses to find the hidden five-letter word." palette={palette}>
        <PanelSection label="Read the clues" palette={palette}>
          {([
            ['C', 'Correct spot', 'This letter belongs exactly here.', '#226B44', '#fff'],
            ['R', 'Somewhere else', 'The word contains this letter, but not in this spot.', '#F4CD72', '#17231A'],
            ['X', 'Not in the word', 'Try a different letter in your next guess.', '#33464A', '#fff'],
          ]).map(([letter, title, caption, bg, fg]) => (
            <View key={letter} style={az.legendRow}>
              <Text style={[az.legendTile, { backgroundColor: bg, color: fg }]}>{letter}</Text>
              <View style={az.flex}><Text style={[az.strong, themed.titleText]}>{title}</Text><Text style={[az.caption, themed.mutedText]}>{caption}</Text></View>
            </View>
          ))}
        </PanelSection>
        <PanelSection label="Choose how to play" palette={palette}>
          <Text style={[az.caption, themed.bodyText]}>Solo gives you a fresh puzzle whenever you want. Daily gives everyone the same word. In Party, join by room code and use shared or individual boards.</Text>
        </PanelSection>
        <PanelAction label="Back to Wordle" onPress={() => setHelpModal(false)} palette={palette} />
      </WordlePanel>

      <WordlePanel visible={statsModal} close={() => setStatsModal(false)} title="Your statistics"
        section="PLAYER PROGRESS" caption="Progress on this device, by difficulty." palette={palette}>
        <PanelSection label="Game history" palette={palette}>
          <StatsSummary palette={palette} stats={stats} activeTab={statsTab} onTabChange={setStatsTab} />
        </PanelSection>
        <PanelAction label="Open leaderboard" hint="Compare scores with other players" onPress={() => { setStatsModal(false); void openLeaderboard('overall'); }} palette={palette} />
      </WordlePanel>

      <WordlePanel visible={profileModal} close={closeProfile} title="Create your profile"
        section="PLAYER ACCOUNT" caption="Play as a guest any time. A profile is needed only for ranking and friends." palette={palette}>
        <PanelSection label="Public username" palette={palette}>
          <Text style={[az.caption, themed.mutedText]}>3 to 16 characters: letters, numbers, or underscores. Your profile is remembered on this device.</Text>
          <TextInput accessibilityLabel="Public username" value={usernameInput} maxLength={16}
            onChangeText={(value) => { setUsernameInput(value.toLowerCase().replace(/[^a-z0-9_]/g, '')); setUsernameStatus(''); }}
            placeholder="e.g. word_player" autoCapitalize="none" autoCorrect={false}
            returnKeyType="done" onSubmitEditing={() => void saveLeaderboardProfile()}
            placeholderTextColor={palette.muted} style={[styles.input, themed.input]} />
          {!!usernameStatus && <Text accessibilityRole="alert" style={styles.fieldError}>{usernameStatus}</Text>}
          <PanelAction label={`${selectedEmoji}  Choose avatar`} onPress={() => setEmojiModal(true)} palette={palette} />
        </PanelSection>
        <TouchableOpacity accessibilityRole="button" accessibilityState={{ busy: usernameSaving, disabled: usernameSaving }}
          disabled={usernameSaving} style={[styles.primaryBtn, usernameSaving && styles.disabledBtn]} onPress={() => void saveLeaderboardProfile()}>
          <Text style={styles.primaryText}>{usernameSaving ? 'Saving…' : 'Save profile'}</Text>
        </TouchableOpacity>
        <PanelAction label="Continue as guest" onPress={closeProfile} palette={palette} />
      </WordlePanel>

      <WordlePanel visible={leaderboardModal} close={() => setLeaderboardModal(false)}
        title="Leaderboard" caption={leaderboardPeriod === 'weekly' ? (leaderboardData?.resets_at ? `Weekly ranks · resets ${formatShortDate(leaderboardData.resets_at)}` : 'Weekly rankings') : 'All-time rankings'} section="RANKINGS" palette={palette}>
        <View style={az.pillRow}>
          {(['weekly', 'all_time'] as LeaderboardPeriod[]).map(period => (
            <PanelChoice key={period} label={period === 'weekly' ? 'This week' : 'All time'} active={leaderboardPeriod === period} onPress={() => void selectLeaderboardPeriod(period)} palette={palette} />
          ))}
        </View>
        <View style={az.pillRow}>
          {(['overall', 'easy', 'moderate', 'difficult', 'prodigy', 'rules'] as LeaderboardTab[]).map(tab => (
            <PanelChoice key={tab} label={tab === 'overall' ? 'Overall' : tab === 'rules' ? 'Scoring' : DIFF_META[tab].label}
              active={leaderboardTab === tab} onPress={() => { setLeaderboardTab(tab); if (tab !== 'rules') void refreshLeaderboard(tab, leaderboardPeriod); }} palette={palette} />
          ))}
        </View>
        {!leaderboardProfile && <PanelSection label="Rank your games" palette={palette}>
          <PanelAction label="Create a username" hint="Optional. You can still play as a guest." onPress={() => { setLeaderboardModal(false); ensureLeaderboardProfile('leaderboard'); }} palette={palette} />
        </PanelSection>}
            {leaderboardTab === 'rules' ? (
              <View style={[styles.rulesBox, themed.panel]}>
                <Text style={[styles.ruleTitle, themed.titleText]}>Scoring Rules</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Easy win: 100 points</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Moderate win: 140 points</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Difficult win: 180 points</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Prodigy win: 250 points</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Efficiency bonus: 10 × remaining guesses</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>No-hint bonus: +15</Text>
                <Text style={[styles.ruleText, themed.bodyText]}>Hint penalty: -10 × hints used</Text>
                <Text style={[styles.ruleExample, themed.mutedText]}>Example: Easy win in 4 guesses with no hints = 100 + 20 + 15 = 135.</Text>
              </View>
            ) : leaderboardLoading ? (
              <View style={styles.boardLoading}><ActivityIndicator color="#16C75A" /><Text style={styles.boardLoadingText}>Loading rankings...</Text></View>
            ) : !leaderboardData ? (
              <PanelAction label="Retry rankings" hint="Could not reach the leaderboard" onPress={() => void refreshLeaderboard(leaderboardTab, leaderboardPeriod)} palette={palette} />
            ) : (
              <View style={styles.leaderboardListContent}>
                {leaderboardData?.current_user && !leaderboardData.entries.some(entry => entry.user_id === leaderboardData.current_user?.user_id) && (
                  <LeaderboardRow entry={leaderboardData.current_user} current palette={palette} onPress={openPublicProfile} />
                )}
                {(leaderboardData?.entries ?? []).map(entry => (
                  <LeaderboardRow key={entry.user_id} entry={entry} current={entry.user_id === leaderboardProfile?.user_id} palette={palette} onPress={openPublicProfile} />
                ))}
                {!leaderboardData?.entries?.length && <Text style={[styles.hintEmptyText, themed.mutedText]}>No ranked games yet. Finish a puzzle to appear here.</Text>}
              </View>
            )}

      </WordlePanel>

      <WordlePanel visible={publicProfileModal} close={() => setPublicProfileModal(false)}
        title={publicProfile ? `${publicProfile.player.emoji || '🙂'}  ${publicProfile.player.username}` : 'Player profile'} caption={publicProfile ? `Weekly rank #${publicProfile.ranks.weekly ?? '–'} · All time #${publicProfile.ranks.all_time ?? '–'}` : 'Public stats and achievement progress'} section="PLAYER PROFILE" palette={palette}>
            {publicProfileLoading ? (
              <View style={styles.boardLoading}><ActivityIndicator color="#16C75A" /><Text style={styles.boardLoadingText}>Loading profile...</Text></View>
            ) : publicProfile ? (
              <View style={styles.publicProfileContent}>
                {publicProfile.player.user_id !== leaderboardProfile?.user_id && (
                  <View style={styles.profileActions}>
                    {isFriend(publicProfile.player.user_id) ? (
                      <>
                        <View style={styles.profileActionRow}>
                          <TouchableOpacity disabled={!selectedProfileFriend?.online || !(roomId || sessionId) || pendingInviteUserId === publicProfile.player.user_id} style={[styles.inlineAction, (!selectedProfileFriend?.online || !(roomId || sessionId) || pendingInviteUserId === publicProfile.player.user_id) && styles.disabledBtn]} onPress={() => sendInviteToFriend(publicProfile.player.user_id)}>
                            <Text style={styles.inlineActionText}>{pendingInviteUserId === publicProfile.player.user_id ? 'Pending' : 'Invite'}</Text>
                          </TouchableOpacity>
                        </View>
                        <TouchableOpacity style={[styles.declineBtn, styles.profileSmallDanger]} onPress={() => removeFriend(publicProfile.player.user_id)}><Text style={styles.declineText}>Remove</Text></TouchableOpacity>
                      </>
                    ) : (
                      <TouchableOpacity disabled={hasOutgoingFriendRequest(publicProfile.player.user_id)} style={[styles.primaryBtn, hasOutgoingFriendRequest(publicProfile.player.user_id) && styles.disabledBtn]} onPress={() => sendFriendRequest(publicProfile.player.user_id)}>
                        <Text style={styles.primaryText}>{hasOutgoingFriendRequest(publicProfile.player.user_id) ? 'Request Sent' : 'Add Friend'}</Text>
                      </TouchableOpacity>
                    )}
                  </View>
                )}
                <View style={styles.leaderboardTabs}>
                  {(['overall', 'easy', 'moderate', 'difficult', 'prodigy'] as StatsTab[]).map(tab => (
                    <TouchableOpacity key={tab} style={[styles.leaderboardTab, publicProfileTab === tab && styles.leaderboardTabActive]} onPress={() => setPublicProfileTab(tab)}>
                      <Text style={[styles.leaderboardTabText, publicProfileTab === tab && styles.leaderboardTabTextActive]}>{tab}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
                <PublicStatsPanel palette={palette} stats={publicProfile.all_time[publicProfileTab]} weeklyStats={publicProfile.weekly[publicProfileTab]} />
                <Text style={styles.achievementSectionTitle}>Achievements</Text>
                <View style={styles.achievementList}>
                  {publicProfile.achievements.map(item => <AchievementCard key={item.id} item={item} palette={palette} />)}
                </View>
              </View>
            ) : (
              <Text style={styles.hintEmptyText}>Could not load this player’s statistics. Close this view and try again.</Text>
            )}

      </WordlePanel>

      <WordlePanel visible={settingsModal} close={() => setSettingsModal(false)} title="Settings"
        section="MAKE IT YOURS" caption="Preferences are remembered on this device." palette={palette}>
        <PanelSection label="Appearance" palette={palette}>
          <View style={az.pillRow}>{(['dark', 'light'] as const).map(mode => (
            <PanelChoice key={mode} label={mode === 'dark' ? 'Dark' : 'Light'} active={settings.theme === mode} onPress={() => updateSetting('theme', mode)} palette={palette} />
          ))}</View>
        </PanelSection>
        <PanelSection label="Gameplay" palette={palette}>
          <SettingToggle palette={palette} label="Sound effects" note="Play a sound when typing and submitting guesses" value={settings.sound} onPress={() => updateSetting('sound', !settings.sound)} />
          <SettingToggle palette={palette} label="Vibration" value={settings.vibration && supportsVibration} disabled={!supportsVibration}
            note={!supportsVibration ? 'Not supported on this browser' : 'Feel feedback when tapping keys'} onPress={() => supportsVibration && updateSetting('vibration', !settings.vibration)} />
          <Text style={[az.strong, themed.titleText]}>Default difficulty</Text>
          <View style={az.pillRow}>{Object.entries(DIFF_META).map(([key, meta]) => (
            <PanelChoice key={key} label={meta.label} active={settings.defaultDifficulty === key} onPress={() => updateSetting('defaultDifficulty', key)} palette={palette} />
          ))}</View>
          <Text style={[az.caption, themed.mutedText]}>In-game voice is currently unavailable. Room text chat still works.</Text>
        </PanelSection>
        <PanelSection label="Profile & help" palette={palette}>
          {!leaderboardProfile && <PanelAction label="Create a profile" hint="Optional for ranking and friends" onPress={() => { setSettingsModal(false); ensureLeaderboardProfile(); }} palette={palette} />}
          <PanelAction label="Your statistics" hint="See wins, streaks and guess history" onPress={() => { setSettingsModal(false); setStatsModal(true); }} palette={palette} />
          <PanelAction label="Leaderboard" onPress={() => { setSettingsModal(false); void openLeaderboard('overall'); }} palette={palette} />
          <PanelAction label="How to play" onPress={() => { setSettingsModal(false); setHelpModal(true); }} palette={palette} />
        </PanelSection>
      </WordlePanel>

      <WordlePanel visible={emojiModal} close={() => setEmojiModal(false)} title="Choose your avatar"
        section="PLAYER IDENTITY" caption="Pick an emoji to appear next to your name." palette={palette}>
        {EMOJI_GROUPS.map((group, index) => (
          <PanelSection key={index} label={['Faces', 'Energy', 'Extras'][index]} palette={palette}>
            <View style={az.pillRow}>{group.map(emoji =>
              <PanelChoice key={emoji} label={emoji} active={selectedEmoji === emoji}
                onPress={() => { setSelectedEmoji(emoji); setEmojiModal(false); }} palette={palette} />
            )}</View>
          </PanelSection>
        ))}
        <PanelAction label="Close avatar picker" onPress={() => setEmojiModal(false)} palette={palette} />
      </WordlePanel>

      <GameSheet visible={chatModal} onClose={() => setChatModal(false)} tone={gameTone} eyebrow={roomId ? `Room ${roomId}` : 'Party'} title="Room chat">
        <ScrollView ref={chatScrollRef} nestedScrollEnabled style={gameStyles.chatList} contentContainerStyle={gameStyles.chatContent}
          keyboardShouldPersistTaps="handled" onContentSizeChange={() => chatScrollRef.current?.scrollToEnd({ animated: false })}>
          {chatMessages.length ? chatMessages.map(message => (
            <ChatBubble key={message.message_id} message={message} mine={message.player_id === playerId} tone={gameTone} />
          )) : <Text style={[gameStyles.body, { color: gameTone.muted }]}>No messages yet. Try a quick reply to get things going.</Text>}
        </ScrollView>
        <ScrollView horizontal contentContainerStyle={gameStyles.playerRail} showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {QUICK_CHATS.map(message => <GameButton key={message} tone={gameTone} onPress={() => sendChat(message)}>{message}</GameButton>)}
        </ScrollView>
        <View style={gameStyles.row}>
          <TextInput value={chatInput} onChangeText={setChatInput} accessibilityLabel="Message to room"
            placeholder="Write a message" placeholderTextColor={gameTone.muted} maxLength={180} returnKeyType="send"
            onSubmitEditing={() => { void sendChat(chatInput); }}
            style={[gameStyles.formField, gameStyles.flex, { backgroundColor: gameTone.secondary, borderColor: gameTone.border, color: gameTone.ink }]} />
          <GameButton tone={gameTone} kind="primary" disabled={!chatInput.trim()} onPress={() => sendChat(chatInput)}>Send</GameButton>
        </View>
      </GameSheet>

      <GameSheet visible={hintModal} onClose={() => setHintModal(false)} tone={gameTone} eyebrow="Hints" title="Puzzle clues">
        {hints.length ? hints.map(hint => (
          <View key={`${hint.level}-${hint.text}`} style={[gameStyles.inviteBox, { backgroundColor: gameTone.softWarn, borderColor: gameTone.border }]}>
            <Text style={[gameStyles.eyebrow, { color: gameTone.warn }]}>Clue {hint.level}{hint.revealed_position && hint.revealed_letter ? ` · ${ordinal(hint.revealed_position)} letter: ${hint.revealed_letter}` : ''}</Text>
            <Text style={[gameStyles.body, { color: gameTone.ink }]}>{hint.text}</Text>
          </View>
        )) : <Text style={[gameStyles.body, { color: gameTone.muted }]}>No clues revealed yet.</Text>}
      </GameSheet>

      <GameSheet visible={showResultOverlay && !leaderboardModal && (view === 'solo' || (view === 'party' && !!roomId))}
        onClose={closeResult} tone={gameTone}
        eyebrow={dailyDate ? 'Daily challenge' : roomId ? 'Party results' : 'Solo results'}
        title={gameStatus === 'won' ? 'Puzzle solved!' : 'Out of guesses'}>
        <View style={[gameStyles.hero, { backgroundColor: gameTone.secondary, borderColor: gameTone.border }]}>
          <View style={gameStyles.wrap}>
            <GameTag tone={gameTone}>{guesses.length}/{maxGuesses} guesses</GameTag>
            {dailyDate && <GameTag tone={gameTone}>{dailyStreak}-day streak</GameTag>}
            {!!hintsUsed && <GameTag tone={gameTone}>Hint-assisted</GameTag>}
          </View>
          {!!answer && <Text style={[gameStyles.code, { color: gameTone.ink }]}>{answer}</Text>}
          {!!results.length && (
            <View style={gameStyles.resultMiniBoard} accessibilityLabel="Board summary">
              {results.map((row, rowIndex) => (
                <View key={rowIndex} style={gameStyles.resultMiniRow}>
                  {row.map((state, colIndex) => (
                    <View key={colIndex} style={[gameStyles.resultMiniCell, { backgroundColor: state === 'correct' ? gameTone.mint : state === 'present' ? gameTone.warn : gameTone.border }]} />
                  ))}
                </View>
              ))}
            </View>
          )}
          {answerInfo && (
            <View style={gameStyles.stack}>
              {!!answerInfo.part_of_speech && <Text style={[gameStyles.eyebrow, { color: gameTone.muted }]}>{answerInfo.part_of_speech}</Text>}
              <Text style={[gameStyles.body, { color: gameTone.ink }]}>{answerInfo.definition}</Text>
              {!!answerInfo.example && <Text style={[gameStyles.small, { color: gameTone.muted }]}>{answerInfo.example}</Text>}
            </View>
          )}
        </View>
        {roomId ? (
          <View style={gameStyles.row}>
            <GameButton tone={gameTone} flexible disabled={resultPending} onPress={() => nextPuzzle('individual')}>Play individually</GameButton>
            <GameButton tone={gameTone} flexible kind="primary" disabled={resultPending} busy={resultPending} onPress={() => nextPuzzle('shared')}>{resultPending ? 'Starting…' : 'Play together'}</GameButton>
          </View>
        ) : (
          <GameButton tone={gameTone} kind="primary" disabled={resultPending} busy={resultPending} onPress={() => nextPuzzle('solo')}>{resultPending ? 'Starting…' : dailyDate ? 'Play unlimited' : 'Play again'}</GameButton>
        )}
        <View style={gameStyles.row}>
          <GameButton tone={gameTone} flexible onPress={closeResult}>Review board</GameButton>
          <GameButton tone={gameTone} flexible onPress={() => { closeResult(); void openLeaderboard('overall'); }}>Leaderboard</GameButton>
        </View>
        {(gameTransitionError || toast?.type === 'error') && <Text accessibilityRole="alert" style={[gameStyles.small, { color: gameTone.danger }]}>{gameTransitionError || toast?.message}</Text>}
      </GameSheet>
    </SafeAreaView>
  );
}

const ordinal = (value: number) => {
  if (value % 100 >= 10 && value % 100 <= 20) return `${value}th`;
  const suffix = value % 10 === 1 ? 'st' : value % 10 === 2 ? 'nd' : value % 10 === 3 ? 'rd' : 'th';
  return `${value}${suffix}`;
};

const ChatBubble: React.FC<{ message: ChatMessage; mine: boolean; tone: GameplayTone }> = ({ message, mine, tone }) => (
  <View style={[gameStyles.bubble, { alignSelf: mine ? 'flex-end' : 'flex-start', backgroundColor: mine ? tone.softMint : tone.secondary, borderColor: tone.border }]}>
    <Text style={[gameStyles.small, { color: tone.muted }]}>{mine ? 'You' : `${message.player_emoji || '🙂'} ${message.player_name}`}</Text>
    <Text style={[gameStyles.body, { color: tone.ink }]}>{message.text}</Text>
  </View>
);

const formatShortDate = (value: string) => {
  try {
    return new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return value;
  }
};

const ScoreSummary = ({ cells, palette }: { cells: [string, string | number][]; palette: PanelPalette }) => (
  <View style={az.metrics}>{cells.map(([label, value]) => (
    <View key={label} style={[az.metric, { borderColor: palette.border, backgroundColor: palette.panel }]}>
      <Text style={[az.metricValue, { color: palette.text }]}>{value}</Text>
      <Text style={[az.caption, { color: palette.muted }]}>{label}</Text>
    </View>
  ))}</View>
);
const GuessDistribution = ({ counts, palette }: { counts: number[]; palette: PanelPalette }) => {
  const largest = Math.max(...counts, 1);
  return <View style={az.distribution}>
    {counts.map((count, idx) => (
      <View key={idx} accessible accessibilityLabel={`${idx + 1} guesses: ${count} wins`} style={az.legendRow}>
        <Text style={[az.caption, { color: palette.muted, width: 18 }]}>{idx + 1}</Text>
        <View style={[az.track, { backgroundColor: palette.border }]}><View style={{ width: `${count / largest * 100}%`, height: 8, backgroundColor: palette.accent }} /></View>
        <Text style={[az.caption, { color: palette.text, minWidth: 18, textAlign: 'right' }]}>{count}</Text>
      </View>
    ))}
  </View>;
};

const PublicStatsPanel: React.FC<{ stats?: PublicStatsScope; weeklyStats?: PublicStatsScope; palette: PanelPalette }> = ({ stats, weeklyStats, palette }) => (
  <PanelSection label="Performance" palette={palette}>
    <ScoreSummary palette={palette} cells={[
      ['Played', stats?.games_played ?? 0], ['Win rate', `${stats?.win_rate ?? 0}%`],
      ['Streak', stats?.current_streak ?? 0], ['Best', stats?.max_streak ?? 0],
    ]} />
    <Text style={[az.caption, { color: palette.muted }]}>Score {stats?.score ?? 0} · This week {weeklyStats?.score ?? 0} · Avg guesses per win: {stats?.avg_guesses ?? '–'}</Text>
    <GuessDistribution palette={palette} counts={stats?.guess_distribution ?? [0, 0, 0, 0, 0, 0]} />
  </PanelSection>
);

const AchievementCard: React.FC<{ item: AchievementProgress; palette: PanelPalette }> = ({ item, palette }) => {
  const pct = Math.min(100, Math.round((item.current / Math.max(item.target, 1)) * 100));
  return (
    <View style={[styles.achievementCard, { backgroundColor: palette.surface, borderColor: item.unlocked ? palette.accent : palette.border }]}>
      <Text style={styles.achievementIcon}>{item.icon}</Text>
      <View style={styles.achievementCopy}>
        <View style={styles.achievementTitleRow}>
          <Text style={[styles.achievementTitle, { color: palette.text }]}>{item.title}</Text>
          <Text style={[styles.achievementStatus, { color: item.unlocked ? palette.accent : palette.muted }]}>{item.unlocked ? 'Unlocked' : `${item.current}/${item.target}`}</Text>
        </View>
        <Text style={[styles.achievementDesc, { color: palette.muted }]}>{item.description}</Text>
        <View style={[styles.achievementTrack, { backgroundColor: palette.border }]}><View style={[styles.achievementFill, { width: `${pct}%`, backgroundColor: palette.accent }]} /></View>
      </View>
    </View>
  );
};

const LeaderboardRow: React.FC<{ entry: LeaderboardEntry; current?: boolean; onPress?: (entry: LeaderboardEntry) => void; palette: PanelPalette }> = ({ entry, current, onPress, palette }) => (
  <TouchableOpacity accessibilityRole="button" accessibilityLabel={`Rank ${entry.rank}, ${entry.username}, ${entry.score} points`} style={[styles.leaderboardRow, { backgroundColor: palette.surface, borderColor: current ? palette.accent : palette.border }]} onPress={() => onPress?.(entry)} activeOpacity={0.82}>
    <Text style={[styles.leaderRank, { color: palette.accent }]}>#{entry.rank}</Text>
    <Text style={styles.leaderEmoji}>{entry.emoji || '🙂'}</Text>
    <View style={styles.leaderNameWrap}>
      <Text style={[styles.leaderName, { color: palette.text }]} numberOfLines={1}>{entry.username}{current ? ' (You)' : ''}</Text>
      <Text style={[styles.leaderMeta, { color: palette.muted }]}>{entry.wins} wins · {entry.win_rate}% · streak {entry.current_streak}/{entry.max_streak}</Text>
    </View>
    <View style={styles.leaderScoreWrap}>
      <Text style={[styles.leaderScore, { color: palette.accent }]}>{entry.score}</Text>
      <Text style={[styles.leaderAvg, { color: palette.muted }]}>{entry.avg_guesses ? `${entry.avg_guesses} avg` : 'no avg'}</Text>
    </View>
  </TouchableOpacity>
);

const IconMark: React.FC<{ name: 'dots' | 'info' | 'x' | 'chat' | 'share' | 'send'; color: string }> = ({ name, color }) => {
  if (name === 'dots') {
    return <View style={styles.verticalDots}>{[0, 1, 2].map(dot => <View key={dot} style={[styles.dotIcon, { backgroundColor: color }]} />)}</View>;
  }
  if (name === 'x') {
    return <Text style={[styles.inlineIconText, { color }]}>×</Text>;
  }
  if (name === 'info') {
    return <Text style={[styles.inlineIconText, { color }]}>i</Text>;
  }
  if (name === 'chat') {
    return (
      <View style={[styles.chatIconBox, { borderColor: color }]}>
        <View style={[styles.chatIconTail, { borderTopColor: color }]} />
      </View>
    );
  }
  if (name === 'share') {
    return <Text style={[styles.inlineIconText, { color }]}>↗</Text>;
  }
  return <Text style={[styles.inlineIconText, { color }]}>›</Text>;
};

const SettingToggle: React.FC<{ label: string; value: boolean; onPress: () => void; palette: PanelPalette; disabled?: boolean; note?: string }> = ({ label, value, onPress, palette, disabled = false, note }) => (
  <TouchableOpacity accessibilityRole="switch" accessibilityLabel={label} aria-checked={value} accessibilityState={{ checked: value, disabled }}
    style={[az.toggleRow, { borderColor: palette.border }, disabled && styles.settingDisabled]} onPress={onPress} disabled={disabled}>
    <View style={az.flex}>
      <Text style={[az.strong, { color: palette.text }]}>{label}</Text>
      {!!note && <Text style={[az.caption, { color: palette.muted }]}>{note}</Text>}
    </View>
    <View style={[styles.toggleTrack, { backgroundColor: value ? palette.accent : palette.border }]}>
      <View style={[styles.toggleThumb, value && styles.toggleThumbOn, { backgroundColor: value ? palette.bg : palette.text }]} />
    </View>
  </TouchableOpacity>
);

const StatsSummary: React.FC<{
  stats: ReturnType<typeof useGameState>['stats'];
  activeTab: StatsTab; onTabChange: (tab: StatsTab) => void; palette: PanelPalette;
}> = ({ stats, activeTab, onTabChange, palette }) => {
  const empty = { gamesPlayed: 0, wins: 0, currentStreak: 0, maxStreak: 0, guessDistribution: [0, 0, 0, 0, 0, 0] };
  const source = activeTab === 'overall' ? stats : stats.byDifficulty?.[activeTab] ?? empty;
  const winPct = source.gamesPlayed ? Math.round(source.wins / source.gamesPlayed * 100) : 0;
  const avg = source.wins ? (source.guessDistribution.reduce((sum, count, i) => sum + count * (i + 1), 0) / source.wins).toFixed(1) : '–';
  return <>
    <View style={az.pillRow}>
      {(['overall', 'easy', 'moderate', 'difficult', 'prodigy'] as StatsTab[]).map(tab => (
        <PanelChoice key={tab} label={tab === 'overall' ? 'Overall' : DIFF_META[tab].label} active={activeTab === tab} onPress={() => onTabChange(tab)} palette={palette} />
      ))}
    </View>
    <ScoreSummary palette={palette} cells={[
      ['Played', source.gamesPlayed], ['Win rate', `${winPct}%`], ['Streak', source.currentStreak], ['Best', source.maxStreak],
    ]} />
    <Text style={[az.caption, { color: palette.muted }]}>Average guesses per win: {avg}</Text>
    {source.wins ? <GuessDistribution palette={palette} counts={source.guessDistribution} />
      : <Text style={[az.caption, { color: palette.muted }]}>Solve a puzzle to see your guess distribution.</Text>}
  </>;
};

const createThemeStyles = (palette: Palette) => StyleSheet.create({
  root: { backgroundColor: palette.bg },
  panel: { backgroundColor: palette.surface, borderColor: palette.border },
  card: { backgroundColor: palette.panel, borderColor: palette.border },
  iconBtn: { backgroundColor: palette.surface, borderColor: palette.border },
  input: { backgroundColor: palette.input, borderColor: palette.border, color: palette.text },
  titleText: { color: palette.text },
  bodyText: { color: palette.text },
  mutedText: { color: palette.muted },
  subtleText: { color: palette.subtle },
  blueAction: { backgroundColor: palette.blue, borderColor: palette.blue },
});

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0F16', alignItems: 'center' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#0B0F16' },
  mutedText: { color: '#9CA3AF', fontSize: 14, marginTop: 10 },
  appFrame: { flex: 1, width: '100%', maxWidth: 440, backgroundColor: '#0B0F16' },
  appFrameWide: { maxWidth: 980, borderLeftWidth: 1, borderRightWidth: 1, borderColor: '#1F2937' },
  lobbyFrame: { backgroundColor: '#0C1713' },
  appFrameHomeWide: { maxWidth: 1240, borderLeftWidth: 0, borderRightWidth: 0 },
  screen: { flex: 1, paddingHorizontal: 20, paddingBottom: 18 },
  scrollScreen: { flexGrow: 1, paddingHorizontal: 20, paddingTop: 12, paddingBottom: 22 },
  centeredScreen: { justifyContent: 'center' },
  floatingBack: { position: 'absolute', left: 20, top: 12, width: 42, height: 42, borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  splashBody: { flex: 1, justifyContent: 'center', gap: 34 },
  brandBlock: { alignItems: 'center' },
  logoMark: { width: 76, height: 76, borderRadius: 20, backgroundColor: '#16C75A', alignItems: 'center', justifyContent: 'center', shadowColor: '#16C75A', shadowOpacity: 0.55, shadowRadius: 24, elevation: 12 },
  logoMarkSmall: { width: 56, height: 56, borderRadius: 16, backgroundColor: '#16C75A', alignItems: 'center', justifyContent: 'center', alignSelf: 'center', marginBottom: 6 },
  logoMarkText: { color: '#fff', fontSize: 34, fontWeight: '900' },
  brand: { color: '#F8FAFC', fontSize: 34, fontWeight: '900', letterSpacing: 0, textAlign: 'center', marginTop: 24 },
  brandAccent: { color: '#16C75A' },
  homeSubtitle: { color: '#F8FAFC', opacity: 0.86, fontSize: 15, marginTop: 8, textAlign: 'center', fontWeight: '700' },
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 8, marginTop: 18 },
  featurePill: { color: '#D1D5DB', fontSize: 11, fontWeight: '800', borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 7, borderRadius: 999 },
  splashActions: { gap: 12 },
  pageTitle: { color: '#F8FAFC', fontSize: 24, fontWeight: '900', textAlign: 'center', marginTop: 18 },
  pageSub: { color: '#9CA3AF', fontSize: 13, fontWeight: '700', textAlign: 'center', marginTop: 6, marginBottom: 24 },
  topBar: { minHeight: 62, flexDirection: 'row', alignItems: 'center', gap: 12 },
  smallIconBtn: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  smallIconText: { color: '#F8FAFC', fontSize: 18, fontWeight: '900' },
  topTitleWrap: { flex: 1, minWidth: 0 },
  topTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '900' },
  topSubtitle: { color: '#9CA3AF', fontSize: 12, fontWeight: '800', marginTop: 2 },
  topActions: { flexDirection: 'row', gap: 5 },
  attemptLabel: { fontSize: 11, fontWeight: '800', paddingHorizontal: 4 },
  modeCard: { minHeight: 108, borderRadius: 18, borderWidth: 1, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 18, marginBottom: 12 },
  soloCard: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  partyCard: { borderColor: '#8B5CF6', backgroundColor: '#201538' },
  modeIcon: { width: 54, height: 54, borderRadius: 18, backgroundColor: '#16C75A', alignItems: 'center', justifyContent: 'center' },
  partyIcon: { backgroundColor: '#8B5CF6' },
  modeIconText: { color: '#fff', fontSize: 24, fontWeight: '900' },
  modeCopy: { flex: 1 },
  modeTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '900', textTransform: 'uppercase' },
  modeDesc: { color: '#D1D5DB', fontSize: 13, lineHeight: 18, marginTop: 6, fontWeight: '700' },
  seoPanel: { marginTop: 18, borderTopWidth: 1, borderTopColor: '#1F2937', paddingTop: 18, gap: 8 },
  seoTitle: { color: '#F8FAFC', fontSize: 18, fontWeight: '900' },
  seoSubtitle: { color: '#16C75A', fontSize: 13, fontWeight: '900', textTransform: 'uppercase', marginTop: 8 },
  seoText: { color: '#CBD5E1', fontSize: 13, lineHeight: 19, fontWeight: '700' },
  seoLinkRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  seoLink: { color: '#60A5FA', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  homeScroll: { flexGrow: 1, paddingHorizontal: 18, paddingVertical: 18 },
  homeScrollMobile: { paddingHorizontal: 12, paddingTop: 10, paddingBottom: 18 },
  difficultyList: { gap: 10, marginTop: 12 },
  diffCard: { minHeight: 76, borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#151C27', padding: 14, flexDirection: 'row', alignItems: 'center', gap: 12 },
  diffBadge: { width: 34, height: 34, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  diffBadgeText: { color: '#fff', fontWeight: '900' },
  diffTextWrap: { flex: 1 },
  diffTitle: { color: '#F8FAFC', fontSize: 14, fontWeight: '900', textTransform: 'uppercase' },
  diffDesc: { color: '#9CA3AF', fontSize: 12, fontWeight: '700', marginTop: 3 },
  diffGuesses: { color: '#D1D5DB', fontSize: 11, fontWeight: '900' },
  primaryBtn: { minHeight: 52, borderRadius: 14, backgroundColor: '#16C75A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, shadowColor: '#16C75A', shadowOpacity: 0.25, shadowRadius: 12, elevation: 4 },
  outlineBtn: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  primaryText: { color: '#fff', fontSize: 13, fontWeight: '900', textTransform: 'uppercase' },
  outlineText: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', textTransform: 'uppercase' },
  inputLabel: { color: '#D1D5DB', fontSize: 11, fontWeight: '900', textTransform: 'uppercase', marginTop: 14, marginBottom: 6 },
  input: { minHeight: 52, borderRadius: 12, borderWidth: 1, borderColor: '#283447', backgroundColor: '#151C27', color: '#F8FAFC', paddingHorizontal: 14, fontSize: 15, fontWeight: '800' },
  challengeInput: { minHeight: 54, borderRadius: 15, borderWidth: 1, borderColor: '#31557E', backgroundColor: '#10243A', color: '#F8FAFC', paddingHorizontal: 16, fontSize: 24, fontWeight: '900', letterSpacing: 7, textAlign: 'center', marginTop: 8 },
  inputError: { borderColor: '#EF4444' },
  profileDisplay: { minHeight: 58, borderRadius: 15, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 12, flexDirection: 'row', alignItems: 'center', gap: 10 },
  profileDisplayEmoji: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#1F2937', textAlign: 'center', textAlignVertical: 'center', fontSize: 20, overflow: 'hidden' },
  fieldError: { color: '#EF4444', fontSize: 12, fontWeight: '800', marginTop: 6 },
  emojiPicker: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  emojiOption: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  emojiOptionActive: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  emojiOptionText: { fontSize: 18 },
  emojiPickerButton: { minHeight: 52, borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14 },
  emojiPickerButtonText: { fontSize: 24 },
  emojiPickerLabel: { color: '#D1D5DB', fontSize: 13, fontWeight: '800' },
  emojiGroup: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, justifyContent: 'center', marginTop: 6 },
  emojiOptionLarge: { width: 42, height: 42, borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  emojiOptionLargeText: { fontSize: 22 },
  createPartyBtn: { marginTop: 14 },
  joinRow: { flexDirection: 'row', gap: 10 },
  joinInput: { flex: 1, letterSpacing: 3, textTransform: 'uppercase' },
  joinBtn: { minHeight: 52, borderRadius: 12, backgroundColor: '#8B5CF6', paddingHorizontal: 18, alignItems: 'center', justifyContent: 'center' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 16 },
  line: { flex: 1, height: 1, backgroundColor: '#283447' },
  dividerText: { color: '#64748B', fontWeight: '900', textTransform: 'uppercase', fontSize: 10 },
  recentBox: { borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 14, marginTop: 16 },
  recentTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', textTransform: 'uppercase' },
  recentEmpty: { color: '#9CA3AF', fontSize: 12, fontWeight: '700', marginTop: 6 },
  recentRow: { minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: '#283447', backgroundColor: '#151C27', paddingHorizontal: 12, marginTop: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  recentCode: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  recentMeta: { color: '#9CA3AF', fontSize: 12, fontWeight: '800' },
  createdBody: { flex: 1, justifyContent: 'center', gap: 14 },
  createdCodeBox: { minHeight: 78, borderRadius: 16, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', alignItems: 'center', justifyContent: 'center' },
  createdCode: { color: '#F8FAFC', fontSize: 30, fontWeight: '900', letterSpacing: 9 },
  waitingText: { color: '#D1D5DB', fontSize: 13, lineHeight: 19, fontWeight: '700', textAlign: 'center', marginVertical: 8 },
  gameScreen: { flex: 1, paddingHorizontal: 9, paddingTop: 8, paddingBottom: 6 },
  partyActionArea: { width: '100%', maxWidth: 520, alignSelf: 'center', position: 'relative', marginBottom: 8 },
  partyActionStrip: { width: '100%', minHeight: 58, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', borderRadius: 16, padding: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-start', gap: 5, overflow: 'hidden' },
  partyVoiceWrap: { flex: 1, minWidth: 0, alignItems: 'flex-start' },
  actionIconBtn: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  challengeAction: { minHeight: 38, borderRadius: 13, borderWidth: 1, borderColor: '#31557E', backgroundColor: '#10243A', paddingHorizontal: 9, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  challengeActionText: { color: '#BFDBFE', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  chatPreviewPopup: { position: 'absolute', left: 8, right: 8, top: 62, minHeight: 38, borderRadius: 13, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', justifyContent: 'center', paddingHorizontal: 10, zIndex: 8 },
  chatPreviewText: { color: '#F8FAFC', fontSize: 11, fontWeight: '800' },
  shareBoardAction: { minHeight: 38, maxWidth: 78, borderRadius: 13, borderWidth: 1, borderColor: '#31557E', backgroundColor: '#2563EB', paddingHorizontal: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, flexShrink: 0 },
  shareBoardText: { color: '#fff', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  chatBadge: { position: 'absolute', right: -3, top: -4, minWidth: 17, height: 17, borderRadius: 9, backgroundColor: '#EF4444', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  chatBadgeText: { color: '#fff', fontSize: 9, fontWeight: '900' },
  voicePanel: { width: '100%', maxWidth: 520, alignSelf: 'center', borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', borderRadius: 16, padding: 9, marginBottom: 8, gap: 6 },
  voicePanelCompact: { paddingVertical: 7, marginBottom: 6, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  voiceLabel: { color: '#9CA3AF', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  playerStrip: { width: '100%', maxWidth: 520, alignSelf: 'center', flexDirection: 'row', gap: 6, marginBottom: 8 },
  playerStripCompact: { marginBottom: 4, justifyContent: 'center' },
  playerChip: { flex: 1, minHeight: 34, borderRadius: 12, backgroundColor: '#111827', borderWidth: 1, borderColor: '#283447', flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, gap: 6 },
  playerChipCompact: { flex: 0, width: 45, minHeight: 32, justifyContent: 'center', paddingHorizontal: 5 },
  playerChipText: { flex: 1, color: '#F8FAFC', fontSize: 11, fontWeight: '800' },
  boardShell: { flex: 1, width: '100%', maxWidth: 520, alignSelf: 'center', alignItems: 'center', justifyContent: 'flex-start', minHeight: 0 },
  boardLoading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  boardLoadingText: { color: '#9CA3AF', fontSize: 12, fontWeight: '800' },
  toastSlot: { height: 24, justifyContent: 'center' },
  toast: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 999 },
  toastText: { color: '#fff', fontSize: 12, fontWeight: '900' },
  warningToastText: { color: '#111827' },
  hintBar: { width: '100%', maxWidth: 420, minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 6 },
  hintButton: { minHeight: 34, borderRadius: 12, backgroundColor: '#2A2108', borderWidth: 1, borderColor: '#FACC15', paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
  hintButtonDisabled: { opacity: 0.5 },
  hintButtonText: { color: '#FDE68A', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  hintTrayButton: { flex: 1, minWidth: 0, minHeight: 34, flexDirection: 'row', alignItems: 'center', gap: 6 },
  hintPreviewChip: { flex: 1, minWidth: 0 },
  hintTextChip: { minHeight: 34, borderRadius: 12, backgroundColor: '#2A2108', borderWidth: 1, borderColor: '#B45309', paddingHorizontal: 10, justifyContent: 'center' },
  hintChipKicker: { color: '#FACC15', fontSize: 8, fontWeight: '900', textTransform: 'uppercase' },
  hintInlineText: { color: '#FDE68A', fontSize: 10, fontWeight: '800' },
  hintLetterPill: { minHeight: 34, borderRadius: 12, backgroundColor: '#14331F', borderWidth: 1, borderColor: '#16C75A', paddingHorizontal: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  hintLetterLabel: { color: '#BBF7D0', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  hintLetterValue: { minWidth: 28, textAlign: 'center', color: '#FFFFFF', fontSize: 16, fontWeight: '900' },
  hintFullCard: { borderRadius: 16, borderWidth: 1, borderColor: '#B45309', backgroundColor: '#2A2108', padding: 14, gap: 8 },
  hintFullHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  hintFullKicker: { color: '#FACC15', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  hintFullText: { color: '#FDE68A', fontSize: 14, lineHeight: 20, fontWeight: '800' },
  hintFullLetterBadge: { borderRadius: 999, backgroundColor: '#14331F', borderWidth: 1, borderColor: '#16C75A', paddingHorizontal: 10, paddingVertical: 4 },
  hintFullLetterBadgeText: { color: '#BBF7D0', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  hintEmptyText: { color: '#9CA3AF', fontSize: 13, fontWeight: '800', textAlign: 'center', paddingVertical: 8 },
  segment: { width: '100%', maxWidth: 420, flexDirection: 'row', borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', borderRadius: 14, padding: 3, marginBottom: 8, zIndex: 4 },
  segmentBtn: { flex: 1, paddingVertical: 7, paddingHorizontal: 6, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  segmentActive: { backgroundColor: '#16C75A' },
  segmentText: { color: '#9CA3AF', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  segmentTextActive: { color: '#fff' },
  challengeProgressPanel: { width: 74, alignSelf: 'stretch', maxHeight: '100%', borderRadius: 14, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 5 },
  challengeProgressList: { gap: 6, alignItems: 'center' },
  challengeChip: { width: 62, minHeight: 70, borderRadius: 12, borderWidth: 1, borderColor: '#283447', backgroundColor: '#0B1220', padding: 5, alignItems: 'center', gap: 4 },
  challengeChipMine: { borderColor: '#16C75A', backgroundColor: '#08251A' },
  challengeChipEmoji: { width: 28, height: 28, borderRadius: 14, backgroundColor: '#1F2937', textAlign: 'center', textAlignVertical: 'center', fontSize: 16, overflow: 'hidden' },
  challengeChipBody: { width: '100%', minWidth: 0, alignItems: 'center' },
  challengeChipName: { color: '#F8FAFC', fontSize: 9, fontWeight: '900', maxWidth: 50 },
  challengeChipMeta: { color: '#93C5FD', fontSize: 9, fontWeight: '900', marginTop: 1 },
  challengeMiniGrid: { width: 36, gap: 2 },
  challengeMiniRow: { height: 3, borderRadius: 99, backgroundColor: '#243244' },
  challengeMiniRowFilled: { backgroundColor: '#64748B' },
  challengeMiniRowWon: { backgroundColor: '#16C75A' },
  challengeBoardRow: { flex: 1, width: '100%', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, minHeight: 0 },
  challengeCenter: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', gap: 10 },
  challengeSetupCard: { width: '100%', maxWidth: 340, borderRadius: 18, borderWidth: 1, borderColor: '#31557E', backgroundColor: '#111827', padding: 16, alignItems: 'stretch', gap: 8 },
  challengeSetupTitle: { color: '#F8FAFC', fontSize: 17, fontWeight: '900', textAlign: 'center' },
  challengeSetupText: { color: '#9CA3AF', fontSize: 12, lineHeight: 18, fontWeight: '800', textAlign: 'center' },
  challengeStartBtn: { minHeight: 44, marginTop: 2 },
  gridWrap: { flex: 1, width: '100%', alignItems: 'center', justifyContent: 'center', minHeight: 150, position: 'relative' },
  liveCursor: { position: 'absolute', right: 8, top: 8, zIndex: 3, flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 999, backgroundColor: '#10243A', borderWidth: 1, borderColor: '#31557E', paddingHorizontal: 10, paddingVertical: 6 },
  liveCursorEmoji: { fontSize: 15 },
  liveCursorText: { color: '#BFDBFE', fontSize: 11, fontWeight: '900' },
  prompt: { width: '100%', borderRadius: 14, borderWidth: 1, borderColor: '#FACC15', backgroundColor: '#2A2108', padding: 10, marginBottom: 6 },
  promptText: { color: '#FDE68A', fontWeight: '800', fontSize: 13 },
  promptRow: { flexDirection: 'row', gap: 8, marginTop: 8 },
  acceptBtn: { backgroundColor: '#16C75A', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 8 },
  acceptText: { color: '#FFFFFF', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  declineBtn: { borderRadius: 12, borderWidth: 1, borderColor: '#EF4444', paddingHorizontal: 12, paddingVertical: 8 },
  declineText: { color: '#FCA5A5', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  disabledBtn: { opacity: 0.45 },
  socialSection: { gap: 8, marginTop: 4 },
  friendsScroll: { maxHeight: 520 },
  socialSectionTitle: { color: '#F8FAFC', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  socialRow: { minHeight: 54, borderRadius: 15, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 9 },
  socialAvatar: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#1F2937', textAlign: 'center', textAlignVertical: 'center', fontSize: 18, overflow: 'hidden' },
  socialInfo: { flex: 1, minWidth: 0 },
  socialName: { color: '#F8FAFC', fontSize: 13, fontWeight: '900' },
  socialMeta: { color: '#9CA3AF', fontSize: 11, fontWeight: '800', marginTop: 2, textTransform: 'capitalize' },
  profileActions: { gap: 6, marginBottom: 8 },
  profileActionRow: { flexDirection: 'row', gap: 6 },
  friendRowWrap: { position: 'relative', zIndex: 1 },
  friendRowWrapOpen: { zIndex: 30 },
  friendDotsBtn: { width: 36, height: 36, borderRadius: 12, borderWidth: 1, borderColor: '#283447', backgroundColor: '#151C27', alignItems: 'center', justifyContent: 'center' },
  friendMenu: { position: 'absolute', right: 0, top: 42, width: 150, borderRadius: 14, borderWidth: 1, borderColor: '#31557E', backgroundColor: '#0F172A', padding: 5, gap: 5, shadowColor: '#000', shadowOpacity: 0.28, shadowRadius: 14, shadowOffset: { width: 0, height: 8 }, elevation: 12 },
  friendMenuBtn: { minHeight: 30, borderRadius: 9, backgroundColor: '#10243A', borderWidth: 1, borderColor: '#31557E', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  friendMenuText: { color: '#93C5FD', fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  friendRemoveBtn: { backgroundColor: '#2A1115', borderColor: '#7F1D1D' },
  friendRemoveText: { color: '#FCA5A5', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  onlineDotActive: { backgroundColor: '#16C75A' },
  onlineDotMuted: { backgroundColor: '#64748B' },
  inviteText: { color: '#FDE68A', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  emptySocialText: { color: '#9CA3AF', fontSize: 12, fontWeight: '800', textAlign: 'center', paddingVertical: 8 },
  invitePopup: { position: 'absolute', left: 22, right: 22, top: '34%', borderRadius: 22, borderWidth: 1, borderColor: '#283447', backgroundColor: '#151C27', padding: 20, gap: 10, alignItems: 'center' },
  ghostBtn: { minHeight: 44, borderRadius: 14, borderWidth: 1, borderColor: '#283447', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  btnText: { color: '#fff', fontWeight: '900', fontSize: 12 },
  ghostText: { color: '#F8FAFC', fontWeight: '900', fontSize: 12, textTransform: 'uppercase' },
  inlineAction: { flex: 1, minHeight: 34, borderRadius: 11, backgroundColor: '#10243A', borderWidth: 1, borderColor: '#31557E', paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center' },
  inlineActionText: { color: '#60A5FA', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  profileSmallDanger: { minHeight: 34, alignItems: 'center', justifyContent: 'center' },
  typingLine: { color: '#9CA3AF', fontSize: 11, fontWeight: '800', minHeight: 16, marginTop: 3 },
  modalBackdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.62)' },
  sheet: { backgroundColor: '#151C27', borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, borderWidth: 1, borderColor: '#283447', gap: 12 },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  closeIconBtn: { width: 38, height: 38, borderRadius: 13, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', alignItems: 'center', justifyContent: 'center' },
  sheetTitle: { color: '#F8FAFC', fontSize: 20, fontWeight: '900', marginBottom: 4 },
  sheetRow: { borderWidth: 1, borderColor: '#283447', borderRadius: 16, padding: 14, backgroundColor: '#111827' },
  sheetRowTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '900' },
  sheetRowMeta: { color: '#9CA3AF', fontSize: 13, marginTop: 4 },
  inviteCard: { borderRadius: 16, backgroundColor: '#111827', borderWidth: 1, borderColor: '#283447', padding: 14, gap: 12 },
  inviteActions: { flexDirection: 'row', gap: 10 },
  inviteBtn: { flex: 1, minHeight: 42, borderRadius: 12, borderWidth: 1, borderColor: '#175E35', backgroundColor: '#10251A', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  shareBtn: { borderColor: '#31557E', backgroundColor: '#10243A' },
  copyCode: { color: '#F8FAFC', fontSize: 24, fontWeight: '900', letterSpacing: 4 },
  copyLabel: { color: '#16C75A', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  shareLabel: { color: '#60A5FA', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  playerList: { gap: 8 },
  playerRow: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 38 },
  avatarDot: { width: 24, height: 24, borderRadius: 12, backgroundColor: '#8B5CF6', alignItems: 'center', justifyContent: 'center' },
  ownerDot: { backgroundColor: '#16C75A' },
  avatarEmoji: { fontSize: 13 },
  playerName: { flex: 1, color: '#F8FAFC', fontSize: 14, fontWeight: '800' },
  onlineDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#16C75A' },
  dangerBtn: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: '#EF4444', alignItems: 'center', justifyContent: 'center' },
  dangerText: { color: '#EF4444', fontWeight: '900', textTransform: 'uppercase' },
  infoGrid: { borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 12, gap: 10 },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 10 },
  infoLabel: { color: '#9CA3AF', fontSize: 12, fontWeight: '800' },
  infoValue: { color: '#F8FAFC', fontSize: 12, fontWeight: '900' },
  centerModal: { flex: 1, backgroundColor: 'rgba(0,0,0,0.68)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  helpCard: { width: '100%', maxWidth: 390, borderRadius: 24, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', padding: 20, gap: 14 },
  helpText: { color: '#D1D5DB', fontSize: 14, lineHeight: 21, fontWeight: '700' },
  exampleWord: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  exampleTile: { width: 42, height: 42, borderRadius: 8, alignItems: 'center', justifyContent: 'center', backgroundColor: '#334155' },
  exampleGreen: { backgroundColor: '#16C75A' },
  exampleYellow: { backgroundColor: '#FACC15' },
  exampleGray: { backgroundColor: '#64748B' },
  exampleLetter: { color: '#fff', fontWeight: '900', fontSize: 18 },
  menuCard: { width: '100%', maxWidth: 390, borderRadius: 24, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', padding: 14, gap: 8 },
  leaderboardCard: { width: '100%', maxWidth: 720, maxHeight: '88%', borderRadius: 24, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', padding: 14, gap: 10 },
  publicProfileCard: { width: '100%', maxWidth: 620, maxHeight: '88%', borderRadius: 24, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', padding: 14, gap: 10 },
  publicProfileHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1 },
  publicProfileEmoji: { fontSize: 34, width: 42, textAlign: 'center' },
  publicProfileScroll: { maxHeight: 560 },
  publicProfileContent: { gap: 12, paddingBottom: 6 },
  publicStatsBox: { borderRadius: 18, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 14 },
  periodToggle: { flexDirection: 'row', borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', borderRadius: 14, padding: 4, gap: 4 },
  periodPill: { flex: 1, minHeight: 34, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  periodPillActive: { backgroundColor: '#16C75A' },
  periodPillText: { color: '#9CA3AF', fontSize: 12, fontWeight: '900', textTransform: 'uppercase' },
  periodPillTextActive: { color: '#FFFFFF' },
  leaderboardTabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  leaderboardTab: { minHeight: 32, borderRadius: 10, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 10, alignItems: 'center', justifyContent: 'center' },
  leaderboardTabActive: { borderColor: '#FACC15', backgroundColor: '#2A2108' },
  leaderboardTabText: { color: '#9CA3AF', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  leaderboardTabTextActive: { color: '#FDE68A' },
  leaderboardList: { maxHeight: 440 },
  leaderboardListContent: { gap: 8, paddingVertical: 4 },
  leaderboardRow: { minHeight: 64, borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 10, paddingVertical: 9, flexDirection: 'row', alignItems: 'center', gap: 9 },
  leaderboardRowCurrent: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  leaderRank: { width: 42, color: '#FDE68A', fontSize: 13, fontWeight: '900' },
  leaderEmoji: { fontSize: 24, width: 30, textAlign: 'center' },
  leaderNameWrap: { flex: 1, minWidth: 0 },
  leaderName: { color: '#F8FAFC', fontSize: 14, fontWeight: '900' },
  leaderMeta: { color: '#9CA3AF', fontSize: 11, fontWeight: '800', marginTop: 3 },
  leaderScoreWrap: { alignItems: 'flex-end', minWidth: 58 },
  leaderScore: { color: '#16C75A', fontSize: 18, fontWeight: '900' },
  leaderAvg: { color: '#9CA3AF', fontSize: 10, fontWeight: '800' },
  leaderBadges: { color: '#FDE68A', fontSize: 10, fontWeight: '800', marginTop: 2 },
  achievementSectionTitle: { color: '#F8FAFC', fontSize: 16, fontWeight: '900', marginTop: 4 },
  achievementList: { gap: 8 },
  achievementCard: { minHeight: 72, borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 10, flexDirection: 'row', alignItems: 'center', gap: 10 },
  achievementUnlocked: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  achievementIcon: { width: 34, fontSize: 24, textAlign: 'center' },
  achievementCopy: { flex: 1, minWidth: 0, gap: 5 },
  achievementTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  achievementTitle: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', flex: 1 },
  achievementStatus: { color: '#9CA3AF', fontSize: 10, fontWeight: '900', textTransform: 'uppercase' },
  achievementStatusUnlocked: { color: '#16C75A' },
  achievementDesc: { color: '#9CA3AF', fontSize: 11, fontWeight: '700', lineHeight: 15 },
  achievementTrack: { height: 6, borderRadius: 999, backgroundColor: '#283447', overflow: 'hidden' },
  achievementFill: { height: '100%', borderRadius: 999, backgroundColor: '#16C75A' },
  rulesBox: { borderRadius: 18, borderWidth: 1, borderColor: '#FACC15', backgroundColor: '#2A2108', padding: 14, gap: 8 },
  ruleTitle: { color: '#FDE68A', fontSize: 18, fontWeight: '900' },
  ruleText: { color: '#FFF7C2', fontSize: 13, fontWeight: '800', lineHeight: 19 },
  ruleExample: { color: '#F8FAFC', fontSize: 13, fontWeight: '900', lineHeight: 19, marginTop: 5 },
  menuRow: { minHeight: 52, borderRadius: 14, backgroundColor: '#111827', borderWidth: 1, borderColor: '#283447', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  menuText: { color: '#F8FAFC', fontSize: 14, fontWeight: '900' },
  menuMuted: { color: '#9CA3AF', fontSize: 12, fontWeight: '900' },
  chevron: { color: '#9CA3AF', fontSize: 16, fontWeight: '900' },
  settingRow: { minHeight: 52, borderRadius: 14, backgroundColor: '#111827', borderWidth: 1, borderColor: '#283447', paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  settingDisabled: { opacity: 0.58 },
  settingCopy: { flex: 1, gap: 3 },
  settingNote: { color: '#9CA3AF', fontSize: 11, fontWeight: '700' },
  toggleTrack: { width: 46, height: 26, borderRadius: 999, backgroundColor: '#334155', padding: 3, justifyContent: 'center' },
  toggleTrackOn: { backgroundColor: '#16C75A' },
  toggleThumb: { width: 20, height: 20, borderRadius: 999, backgroundColor: '#F8FAFC' },
  toggleThumbOn: { alignSelf: 'flex-end' },
  settingOptions: { flexDirection: 'row', gap: 6 },
  settingPill: { width: 32, height: 32, borderRadius: 10, borderWidth: 1, borderColor: '#283447', alignItems: 'center', justifyContent: 'center', backgroundColor: '#151C27' },
  settingPillText: { color: '#9CA3AF', fontSize: 12, fontWeight: '900' },
  themeToggle: { flexDirection: 'row', gap: 6 },
  themePill: { minWidth: 58, height: 32, borderRadius: 10, borderWidth: 1, borderColor: '#283447', alignItems: 'center', justifyContent: 'center', backgroundColor: '#151C27', paddingHorizontal: 10 },
  themePillActive: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  themePillText: { color: '#9CA3AF', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  themePillTextActive: { color: '#16C75A' },
  verticalDots: { gap: 3, alignItems: 'center', justifyContent: 'center' },
  dotIcon: { width: 4, height: 4, borderRadius: 2 },
  inlineIconText: { fontSize: 20, fontWeight: '900', lineHeight: 22 },
  chatIconBox: { width: 18, height: 14, borderRadius: 5, borderWidth: 2 },
  chatIconTail: { position: 'absolute', left: 3, bottom: -6, width: 0, height: 0, borderLeftWidth: 4, borderRightWidth: 0, borderTopWidth: 6, borderLeftColor: 'transparent' },
  chatList: { maxHeight: 230 },
  chatListContent: { gap: 8, paddingVertical: 4 },
  chatBubble: { alignSelf: 'flex-start', maxWidth: '86%', borderRadius: 14, backgroundColor: '#111827', borderWidth: 1, borderColor: '#283447', paddingHorizontal: 12, paddingVertical: 9 },
  chatBubbleMine: { alignSelf: 'flex-end', backgroundColor: '#10251A', borderColor: '#16C75A' },
  chatAuthor: { color: '#9CA3AF', fontSize: 10, fontWeight: '900', marginBottom: 3 },
  chatText: { color: '#F8FAFC', fontSize: 13, fontWeight: '700', lineHeight: 18 },
  quickChatRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickChatPill: { minHeight: 34, borderRadius: 999, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', paddingHorizontal: 11, alignItems: 'center', justifyContent: 'center' },
  quickChatText: { color: '#F8FAFC', fontSize: 11, fontWeight: '800' },
  chatInputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chatInput: { flex: 1, minHeight: 44 },
  chatSendBtn: { width: 44, height: 44, borderRadius: 14, backgroundColor: '#16C75A', alignItems: 'center', justifyContent: 'center' },
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(11,15,22,0.94)', alignItems: 'center', justifyContent: 'center', padding: 20 },
  resultCard: { width: '100%', maxWidth: 360, borderRadius: 24, backgroundColor: '#151C27', borderWidth: 1, borderColor: '#283447', padding: 20, gap: 12, alignItems: 'stretch' },
  resultTitle: { fontSize: 28, fontWeight: '900', textAlign: 'center' },
  win: { color: '#FACC15' },
  loss: { color: '#EF4444' },
  answerText: { color: '#F8FAFC', textAlign: 'center', fontSize: 16, fontWeight: '800' },
  hintAssistedText: { color: '#FDE68A', textAlign: 'center', fontSize: 11, fontWeight: '900', textTransform: 'uppercase' },
  meaningCard: { borderRadius: 16, borderWidth: 1, borderColor: '#283447', backgroundColor: '#111827', padding: 14, gap: 5 },
  meaningWord: { color: '#F8FAFC', fontSize: 18, fontWeight: '900', textTransform: 'uppercase', textAlign: 'center' },
  meaningPos: { color: '#16C75A', fontSize: 11, fontWeight: '900', textTransform: 'uppercase', textAlign: 'center' },
  meaningDefinition: { color: '#D1D5DB', fontSize: 13, lineHeight: 18, fontWeight: '800', textAlign: 'center' },
  meaningExample: { color: '#9CA3AF', fontSize: 12, lineHeight: 17, fontWeight: '700', textAlign: 'center', fontStyle: 'italic' },
  statsRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 },
  statsTabs: { flexDirection: 'row', gap: 4, marginBottom: 14 },
  statsTab: { flex: 1, minHeight: 30, borderRadius: 10, borderWidth: 1, borderColor: '#283447', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 4 },
  statsTabActive: { borderColor: '#16C75A', backgroundColor: '#10251A' },
  statsTabText: { color: '#9CA3AF', fontSize: 9, fontWeight: '900', textTransform: 'uppercase' },
  statsTabTextActive: { color: '#16C75A' },
  statBox: { alignItems: 'center', flex: 1 },
  statValue: { color: '#F8FAFC', fontSize: 24, fontWeight: '900' },
  statLabel: { color: '#9CA3AF', fontSize: 10, textTransform: 'uppercase', fontWeight: '800' },
  avgLine: { color: '#9CA3AF', fontSize: 13, textAlign: 'center', marginBottom: 10 },
  distRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 5 },
  distNum: { width: 18, color: '#F8FAFC', fontWeight: '900', textAlign: 'right' },
  distBar: { height: 22, minWidth: 24, borderRadius: 5, backgroundColor: '#16C75A', alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 7 },
  distCount: { color: '#fff', fontWeight: '900', fontSize: 12 },
});

const az = StyleSheet.create({
  pillRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  legendRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 3 },
  legendTile: { width: 42, height: 42, lineHeight: 42, textAlign: 'center', borderRadius: 9, fontSize: 19, fontWeight: '800', overflow: 'hidden' },
  flex: { flex: 1, gap: 3, minWidth: 0 },
  strong: { fontSize: 14, fontWeight: '800' },
  caption: { fontSize: 13, lineHeight: 19 },
  metrics: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  metric: { flexGrow: 1, minWidth: 55, borderWidth: 1, borderRadius: 11, padding: 9, gap: 3, alignItems: 'center' },
  metricValue: { fontSize: 22, fontWeight: '800' },
  distribution: { gap: 2 },
  track: { flex: 1, height: 8, borderRadius: 5, overflow: 'hidden' },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 47, paddingVertical: 5 },
});
