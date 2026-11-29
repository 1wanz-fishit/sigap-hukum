import React from 'react';
import { View, StyleSheet, Platform } from 'react-native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import AdminHomeScreen from '../screens/admin/AdminHomeScreen';
import AdminPengajuanListScreen from '../screens/admin/AdminPengajuanListScreen';
import DokumentasiScreen from '../screens/common/DokumentasiScreen';
import AdvokatScreen from '../screens/common/AdvokatScreen';
import AkunScreen from '../screens/umum/AkunScreen';
import { colors, typography, iconSizes } from '../theme';

const Tab = createBottomTabNavigator();

export default function AdminTabs() {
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
          height: 64,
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
        name="Beranda"
        component={AdminHomeScreen}
        options={{
          tabBarLabel: 'Beranda',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons name={focused ? 'home' : 'home-outline'} size={iconSizes.md} color={color} />
          ),
        }}
      />
      <Tab.Screen
        name="Dokumentasi"
        component={DokumentasiScreen}
        options={{
          tabBarLabel: 'Dokumentasi',
          tabBarIcon: ({ color, focused }) => (
            <Ionicons
              name={focused ? 'folder-open' : 'folder-open-outline'}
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
          tabBarLabelStyle: {
            fontSize: typography.size.xxs,
            fontWeight: typography.weight.bold,
            color: colors.primary,
            marginTop: 2,
          },
          tabBarIcon: ({ focused }) => (
            <View style={[styles.centerButton, focused && styles.centerButtonActive]}>
              <Ionicons
                name={focused ? 'document-text' : 'document-text-outline'}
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
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: -16,
    borderWidth: 3,
    borderColor: colors.white,
    ...Platform.select({
      ios: {
        shadowColor: colors.primary,
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.35,
        shadowRadius: 5,
      },
      android: {
        elevation: 6,
      },
      web: {
        boxShadow: '0 4px 10px rgba(0, 32, 130, 0.35)',
      },
    }),
  },
  centerButtonActive: {
    backgroundColor: colors.primaryDark,
    borderColor: colors.gold,
    borderWidth: 3,
  },
});
