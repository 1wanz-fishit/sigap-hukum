import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import PelaporHomeScreen from '../screens/pelapor/PelaporHomeScreen';
import AjukanScreen from '../screens/pelapor/AjukanScreen';
import RiwayatScreen from '../screens/pelapor/RiwayatScreen';
import AdvokatScreen from '../screens/common/AdvokatScreen';
import AkunScreen from '../screens/umum/AkunScreen';
import { colors, spacing, typography, iconSizes } from '../theme';

const Tab = createBottomTabNavigator();

export default function PelaporTabs() {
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
        name="Beranda"
        component={PelaporHomeScreen}
        options={{
          tabBarLabel: 'Beranda',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={iconSizes.md} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Riwayat"
        component={RiwayatScreen}
        options={{
          tabBarLabel: 'Riwayat',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'time' : 'time-outline'} size={iconSizes.md} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Ajukan"
        component={AjukanScreen}
        options={{
          tabBarLabel: 'Ajukan',
          tabBarLabelStyle: {
            fontSize: typography.size.xxs,
            fontWeight: typography.weight.bold,
            color: colors.primary,
            margin: 0,
          },
          tabBarIcon: ({ focused }) => (
            <View style={[styles.centerButton, focused && styles.centerButtonActive]}>
              <Ionicons
                name="add"
                size={26}
                color={colors.white}
              />
            </View>
          ),
        }}
      />
      <Tab.Screen
        name="Advokat"
        component={AdvokatScreen}
        options={{
          tabBarLabel: 'Advokat',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'people' : 'people-outline'}
              size={iconSizes.md}
              color={color}
            />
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

const styles = StyleSheet.create({
  centerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -14,
    borderWidth: 2,
    borderColor: colors.gold,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 6,
      },
      android: {
        elevation: 8,
      },
      web: {
        boxShadow: '0 4px 12px rgba(0, 32, 130, 0.35)',
      },
    }),
  },
  centerButtonActive: {
    backgroundColor: colors.primaryDark,
    borderColor: '#F59E0B',
    transform: [{ scale: 1.05 }],
  },
});
