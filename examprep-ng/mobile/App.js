import React, {
  useState,
  useEffect,
  useCallback,
  useContext,
  createContext,
} from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform, AppState } from 'react-native';
import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import * as SecureStore from 'expo-secure-store';
import * as Network from 'expo-network';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { ThemeProvider, useScreenTheme, useTheme } from './theme';
import BrandMark from './components/BrandMark';

import LoginScreen from './screens/LoginScreen';
import RegisterScreen from './screens/RegisterScreen';
import ForgotPasswordScreen from './screens/ForgotPasswordScreen';
import OnboardingScreen from './screens/OnboardingScreen';
import DashboardScreen from './screens/DashboardScreen';
import FocusScreen from './screens/FocusScreen';
import PracticeScreen from './screens/PracticeScreen';
import CBTScreen from './screens/CBTScreen';
import ReviewScreen from './screens/ReviewScreen';
import ResultScreen from './screens/ResultScreen';
import WeakTopicsScreen from './screens/WeakTopicsScreen';
import SettingsScreen from './screens/SettingsScreen';
import ClassJoinScreen from './screens/ClassJoinScreen';
import ClassScreen from './screens/ClassScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import VerifiedScreen from './screens/VerifiedScreen';
import BookmarksScreen from './screens/BookmarksScreen';
import ProgressScreen from './screens/ProgressScreen';
import AnalyticsScreen from './screens/AnalyticsScreen';
import PremiumScreen from './screens/PremiumScreen';
import CardPaymentScreen from './screens/CardPaymentScreen';
import SyllabusScreen from './screens/SyllabusScreen';
import ErrorReportingScreen from './screens/ErrorReportingScreen';
import TeacherDashboardScreen from './screens/TeacherDashboardScreen';
import TeacherClassScreen from './screens/TeacherClassScreen';
import CreateAssignmentScreen from './screens/CreateAssignmentScreen';
import StudentPerformanceScreen from './screens/StudentPerformanceScreen';
import AdminDashboardScreen from './screens/AdminDashboardScreen';
import AdminListScreen from './screens/AdminListScreen';
import AdminAnalyticsScreen from './screens/AdminAnalyticsScreen';
import SimpleInfoScreen from './screens/SimpleInfoScreen';
import CreateClassScreen from './screens/CreateClassScreen';
import TeacherLoginScreen from './screens/TeacherLoginScreen';

import { authAPI, API_URL } from './services/api';
import { needsStudentOnboarding } from './services/authGate';

export const AuthContext = createContext();

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const TABS = [
  {
    name: 'Dashboard',
    label: 'Home',
    component: DashboardScreen,
    icon: 'home',
    iconActive: 'home',
  },
  {
    name: 'Practice',
    label: 'Practice',
    component: PracticeScreen,
    icon: 'bulb',
    iconActive: 'bulb',
  },
  {
    name: 'CBT',
    label: 'Mock & Study',
    component: CBTScreen,
    icon: 'stopwatch',
    iconActive: 'stopwatch',
  },
  {
    name: 'Review',
    label: 'Review',
    component: ReviewScreen,
    icon: 'clipboard-outline',
    iconActive: 'clipboard',
  },
  {
    name: 'Settings',
    label: 'Settings',
    component: SettingsScreen,
    icon: 'settings',
    iconActive: 'settings',
  },
];

function MainTabs() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { user } = useContext(AuthContext);
  const role = user?.role;
  const tabs = role === 'admin' ? [
    { name: 'AdminHome', label: 'Home', component: AdminDashboardScreen, icon: 'grid-outline', iconActive: 'grid' },
    { name: 'Analytics', label: 'Analytics', component: AdminAnalyticsScreen, icon: 'stats-chart-outline', iconActive: 'stats-chart' },
    { name: 'Review', label: 'Review', component: ReviewScreen, icon: 'clipboard-outline', iconActive: 'clipboard' },
    { name: 'Settings', label: 'Settings', component: SettingsScreen, icon: 'settings-outline', iconActive: 'settings' },
  ] : role === 'teacher' ? [
    { name: 'TeacherHome', label: 'Home', component: TeacherDashboardScreen, icon: 'school-outline', iconActive: 'school' },
    { name: 'Practice', label: 'Practice', component: PracticeScreen, icon: 'bulb-outline', iconActive: 'bulb' },
    { name: 'Review', label: 'Review', component: ReviewScreen, icon: 'clipboard-outline', iconActive: 'clipboard' },
    { name: 'Settings', label: 'Settings', component: SettingsScreen, icon: 'settings-outline', iconActive: 'settings' },
  ] : TABS;
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          height: 68,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: '600',
          letterSpacing: 0.2,
          marginTop: 2,
        },
        tabBarItemStyle: { justifyContent: 'center' },
      }}
    >
      {tabs.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.component}
          options={{
            tabBarLabel: tab.label,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons
                name={focused ? tab.iconActive : tab.icon}
                size={size || 21}
                color={color}
              />
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

function NoInternetScreen({ onRetry, hint }) {
  const { colors, styles } = useScreenTheme(makeStyles);
  return (
    <View style={styles.noInternet}>
      <View style={styles.noInternetIcon}>
        <Ionicons name="cloud-offline-outline" size={34} color={colors.teal} />
      </View>
      <Text style={styles.noInternetTitle}>No internet</Text>
      <Text style={styles.noInternetCopy}>
        {hint
          ? `Connect to the internet to continue. ${hint}`
          : 'Connect to the internet to continue.'}
      </Text>
      <TouchableOpacity style={styles.retryButton} onPress={onRetry}>
        <Text style={styles.retryText}>Try again</Text>
      </TouchableOpacity>
    </View>
  );
}

function OfflineTabs({ onRetry }) {
  const { colors } = useScreenTheme(makeStyles);
  const offlineScreen = () => (props) => (
    <NoInternetScreen
      {...props}
      onRetry={onRetry}
      hint="Settings and your focus list still work here."
    />
  );
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.brand,
        tabBarInactiveTintColor: colors.muted,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopWidth: 1,
          borderTopColor: colors.line,
          height: 68,
          paddingBottom: 8,
          paddingTop: 8,
        },
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', letterSpacing: 0.2, marginTop: 2 },
        tabBarItemStyle: { justifyContent: 'center' },
      }}
    >
      {TABS.map((tab) => (
        <Tab.Screen
          key={tab.name}
          name={tab.name}
          component={tab.name === 'Settings' ? SettingsScreen : offlineScreen()}
          options={{
            tabBarLabel: tab.label,
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? tab.iconActive : tab.icon} size={size || 21} color={color} />
            ),
          }}
        />
      ))}
    </Tab.Navigator>
  );
}

function OfflineShell({ onRetry }) {
  const blockedScreen = () => () => (
    <NoInternetScreen
      onRetry={onRetry}
      hint="Settings and your focus list still work here."
    />
  );
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="OfflineTabs">
        {() => <OfflineTabs onRetry={onRetry} />}
      </Stack.Screen>
      <Stack.Screen name="Focus" component={FocusScreen} />
      <Stack.Screen name="Review">{blockedScreen()}</Stack.Screen>
      <Stack.Screen name="ClassJoin">{blockedScreen()}</Stack.Screen>
    </Stack.Navigator>
  );
}

function AppShell() {
  const { colors, styles } = useScreenTheme(makeStyles);
  const { isDark } = useTheme();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [isOffline, setIsOffline] = useState(false);
  const [flash, setFlash] = useState('');
  const lastActivityRef = React.useRef(Date.now());
  const INACTIVITY_MS = 15 * 60 * 1000;

  const markActivity = useCallback(() => {
    lastActivityRef.current = Date.now();
  }, []);

  const logoutRef = useRef(() => {});
  useEffect(() => { logoutRef.current = logout; });
  useEffect(() => {
    if (!token) return undefined;
    const doLogout = () => logoutRef.current();
    const check = () => {
      if (Date.now() - lastActivityRef.current >= INACTIVITY_MS) doLogout();
    };
    const interval = setInterval(check, 30000);
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        if (Date.now() - lastActivityRef.current >= INACTIVITY_MS) doLogout();
        else markActivity();
      }
    });
    return () => { clearInterval(interval); sub?.remove?.(); };
  }, [token, markActivity]);

  // Navigation chrome follows the same palette as the screens.
  const baseTheme = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...baseTheme,
    colors: {
      ...baseTheme.colors,
      primary: colors.teal,
      background: colors.ink,
      card: colors.surface,
      text: colors.text,
      border: colors.line,
      notification: colors.amber,
    },
  };

  const checkNetwork = useCallback(async () => {
    try {
      const state = await Network.getNetworkStateAsync();
      setIsOffline(!state.isConnected || state.isInternetReachable === false);
    } catch (_) {
      // A failed probe means we cannot trust live data; use the no-internet state.
      setIsOffline(true);
    }
  }, []);

  useEffect(() => {
    let active = true;
    checkNetwork();
    const subscription = Network.addNetworkStateListener?.((state) => {
      if (active) {
        setIsOffline(!state.isConnected || state.isInternetReachable === false);
      }
    });
    const interval = setInterval(checkNetwork, 10000);
    return () => {
      active = false;
      subscription?.remove?.();
      clearInterval(interval);
    };
  }, [checkNetwork]);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const savedToken = await SecureStore.getItemAsync('token');
        if (savedToken && active) {
          setToken(savedToken);
          const res = await authAPI.getMe();
          if (active) setUser(res?.data?.data?.user || null);
        }
      } catch (_) {
        await SecureStore.deleteItemAsync('token').catch(() => {});
        if (active) {
          setToken(null);
          setUser(null);
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  const login = async (newToken, newUser) => {
    await SecureStore.setItemAsync('token', newToken);
    setToken(newToken);
    setUser(newUser);
    // Auth responses can carry an older user shape. /users/me decides both
    // verification and setup state, so refresh before opening the app shell.
    try {
      const res = await authAPI.getMe();
      const fresh = res?.data?.data?.user;
      if (fresh) setUser(fresh);
    } catch (_) {
      // Keep the verified response user; the gate also checks profile fields.
    }
  };

  const logout = async () => {
    await SecureStore.deleteItemAsync('token');
    setToken(null);
    setUser(null);
    setFlash('');
  };

  const refreshUser = async () => {
    try {
      const res = await authAPI.getMe();
      const fresh = res?.data?.data?.user;
      if (fresh) setUser(fresh);
      return fresh;
    } catch (_) {
      return null;
    }
  };

  if (loading) {
    return (
      <View style={styles.loading}>
        <BrandMark size={104} />
        <Text style={styles.loadingTitle}>ExamPrep NG</Text>
        <Text style={styles.loadingHint}>Getting your exams ready…</Text>
        <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.ink} />
      </View>
    );
  }

  const authValue = {
    login,
    logout,
    token,
    user,
    setUser,
    refreshUser,
    showFlash: setFlash,
    API_URL,
  };

  if (!user) {
    return (
      <AuthContext.Provider value={authValue}>
        <NavigationContainer theme={navTheme}>
          {isOffline ? (
            <NoInternetScreen onRetry={checkNetwork} />
          ) : (
            <Stack.Navigator screenOptions={{ headerShown: false }}>
              <Stack.Screen name="Welcome" component={WelcomeScreen} />
              <Stack.Screen name="Login" component={LoginScreen} />
              <Stack.Screen name="Register" component={RegisterScreen} />
              <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
              <Stack.Screen name="Verified" component={VerifiedScreen} />
              <Stack.Screen name="TeacherLogin" component={TeacherLoginScreen} />
            </Stack.Navigator>
          )}
        </NavigationContainer>
        <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.ink} />
      </AuthContext.Provider>
    );
  }

  // A student who verified their account but quit before finishing the setup
  // form lands back on that form instead of an empty dashboard.
  const needsOnboarding = needsStudentOnboarding(user);

  if (isOffline) {
    return (
      <AuthContext.Provider value={authValue}>
        <View style={styles.root}>
          <NavigationContainer theme={navTheme}>
            <OfflineShell onRetry={checkNetwork} />
          </NavigationContainer>
          <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.ink} />
        </View>
      </AuthContext.Provider>
    );
  }

  return (
    <AuthContext.Provider value={authValue}>
      <View style={styles.root} onTouchStart={markActivity} onStartShouldSetResponderCapture={() => { markActivity(); return false; }}>
          {flash ? (
            <View style={styles.flash}>
              <Text style={styles.flashText}>{flash}</Text>
              <TouchableOpacity
                onPress={() => setFlash('')}
                hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
              >
                <Text style={styles.flashClose}>✕</Text>
              </TouchableOpacity>
            </View>
          ) : null}
          <View style={styles.navigatorHost}>
            <NavigationContainer theme={navTheme}>
              <Stack.Navigator
                initialRouteName={needsOnboarding ? 'Onboarding' : 'Main'}
                screenOptions={{ headerShown: false }}
              >
                <Stack.Screen name="Main" component={MainTabs} />
                <Stack.Screen name="Onboarding" component={OnboardingScreen} />
                <Stack.Screen name="Verified" component={VerifiedScreen} />
                <Stack.Screen name="Focus" component={FocusScreen} />
                <Stack.Screen name="Practice" component={PracticeScreen} />
                <Stack.Screen name="CBT" component={CBTScreen} />
                <Stack.Screen name="Review" component={ReviewScreen} />
                <Stack.Screen name="WeakTopics" component={WeakTopicsScreen} />
                <Stack.Screen name="Result" component={ResultScreen} />
                <Stack.Screen name="ClassJoin" component={ClassJoinScreen} />
                <Stack.Screen name="Class" component={ClassScreen} />
                <Stack.Screen name="Bookmarks" component={BookmarksScreen} />
                <Stack.Screen name="Progress" component={ProgressScreen} />
                <Stack.Screen name="Analytics" component={AnalyticsScreen} />
                <Stack.Screen name="Premium" component={PremiumScreen} />
                <Stack.Screen name="CardPayment" component={CardPaymentScreen} />
                <Stack.Screen name="Syllabus" component={SyllabusScreen} />
                <Stack.Screen name="ErrorReport" component={ErrorReportingScreen} />
                <Stack.Screen name="TeacherHome" component={TeacherDashboardScreen} />
                <Stack.Screen name="TeacherClass" component={TeacherClassScreen} />
                <Stack.Screen name="CreateAssignment" component={CreateAssignmentScreen} />
                <Stack.Screen name="CreateClass" component={CreateClassScreen} />
                <Stack.Screen name="StudentPerformance" component={StudentPerformanceScreen} />
                <Stack.Screen name="AdminHome" component={AdminDashboardScreen} />
                <Stack.Screen name="ManageStudents" component={AdminListScreen} initialParams={{ title: 'Manage Students', subtitle: 'View and manage student accounts.', type: 'students' }} />
                <Stack.Screen name="TeachersAdmin" component={AdminListScreen} initialParams={{ title: 'Teachers', subtitle: 'Review and manage teacher accounts.', type: 'teachers' }} />
                <Stack.Screen name="AdminAnalytics" component={AdminAnalyticsScreen} />
                <Stack.Screen name="ExamManagement" component={AdminListScreen} initialParams={{ title: 'Exam Management', subtitle: 'Manage exams, subjects, and questions.', type: 'questions' }} />
                <Stack.Screen name="PaymentManagement" component={SimpleInfoScreen} initialParams={{ title: 'Payment Management', subtitle: 'Track plans and payment records.', icon: 'card-outline', items: [] }} />
                <Stack.Screen name="ActivityLog" component={SimpleInfoScreen} initialParams={{ title: 'Activity Log', subtitle: 'Recent platform and admin activity.', icon: 'time-outline', items: [] }} />
                <Stack.Screen name="AdminSettings" component={SimpleInfoScreen} initialParams={{ title: 'Admin Settings', subtitle: 'Platform configuration and controls.', icon: 'settings-outline', items: [] }} />
                <Stack.Screen name="AdminProfile" component={SimpleInfoScreen} initialParams={{ title: 'Admin Profile', subtitle: 'Your admin account details.', icon: 'person-circle-outline', items: [] }} />
              </Stack.Navigator>
            </NavigationContainer>
          </View>
          <StatusBar style={isDark ? 'light' : 'dark'} backgroundColor={colors.ink} />
      </View>
    </AuthContext.Provider>
  );
}

const makeStyles = (colors) => StyleSheet.create({
  loading: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
    gap: 12,
  },
  loadingTitle: { color: colors.teal, fontSize: 18, fontWeight: '700', letterSpacing: 0.3 },
  loadingHint: { color: colors.muted, fontSize: 13 },
  root: { flex: 1, backgroundColor: colors.ink },
  navigatorHost: { flex: 1 },
  flash: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: colors.surfaceAlt,
    borderBottomWidth: 1,
    borderBottomColor: colors.teal,
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 44 : 12,
    paddingBottom: 12,
  },
  flashText: { flex: 1, color: colors.mint, fontSize: 13, lineHeight: 18, marginRight: 12 },
  flashClose: { color: colors.teal, fontSize: 16, fontWeight: 'bold' },
  noInternet: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.ink,
    padding: 32,
  },
  noInternetIcon: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.tealSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
  },
  noInternetTitle: { color: colors.text, fontSize: 20, fontWeight: '800', marginBottom: 8 },
  noInternetCopy: {
    color: colors.muted,
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'center',
    maxWidth: 320,
  },
  retryButton: {
    backgroundColor: colors.teal,
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
    marginTop: 24,
  },
  retryText: { color: colors.ink, fontSize: 14, fontWeight: '800' },
});

export default function App() {
  return (
    <ThemeProvider>
      <AppShell />
    </ThemeProvider>
  );
}
