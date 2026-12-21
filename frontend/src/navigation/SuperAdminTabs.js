import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import SuperAdminHomeScreen from '../screens/superadmin/SuperAdminHomeScreen';
import AdminPengajuanListScreen from '../screens/admin/AdminPengajuanListScreen';
import LogAktivitasScreen from '../screens/superadmin/LogAktivitasScreen';
import AkunScreen from '../screens/umum/AkunScreen';
import { colors, spacing, typography, iconSizes } from '../theme';

const Tab = createBottomTabNavigator();

export default function SuperAdminTabs() {
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(8, insets.bottom);

  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.tabBarInactive,
        tabBarStyle: {
          backgroundColor: colors.white,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 58 + bottomPad,
          paddingTop: 8,
          paddingBottom: bottomPad,
          paddingHorizontal: spacing.sm,
        },
        tabBarItemStyle: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
          paddingVertical: 2,
          paddingHorizontal: 2,
          margin: 0,
        },
        tabBarIconStyle: {
          marginBottom: 2,
        },
        tabBarLabelStyle: {
          fontSize: typography.size.xxs,
          fontWeight: typography.weight.medium,
          margin: 0,
        },
      }}
    >
      <Tab.Screen
        name="Dashboard"
        component={SuperAdminHomeScreen}
        options={{
          tabBarLabel: 'Dashboard',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
              size={iconSizes.md}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Pengajuan"
        component={AdminPengajuanListScreen}
        options={{
          tabBarLabel: 'Pengajuan',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'document-text' : 'document-text-outline'}
              size={iconSizes.md}
              color={color}
            />
          ),
        }}
      />
      <Tab.Screen
        name="Log"
        component={LogAktivitasScreen}
        options={{
          tabBarLabel: 'Log Sistem',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'list' : 'list-outline'} size={iconSizes.md} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Akun"
        component={AkunScreen}
        options={{
          tabBarLabel: 'Akun',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={iconSizes.md}
              color={color}
            />
          ),
        }}
      />
    </Tab.Navigator>
  );
}
