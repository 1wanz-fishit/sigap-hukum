import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import SuperAdminHomeScreen from '../screens/superadmin/SuperAdminHomeScreen';
import AdminPengajuanListScreen from '../screens/admin/AdminPengajuanListScreen';
import LogAktivitasScreen from '../screens/superadmin/LogAktivitasScreen';
import AkunScreen from '../screens/umum/AkunScreen';
import { colors, typography, iconSizes } from '../theme';

const Tab = createBottomTabNavigator();

export default function SuperAdminTabs() {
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
          height: 60,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: typography.size.xxs,
          fontWeight: typography.weight.medium,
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
