import React from 'react';
import { View, Text, StyleSheet, ScrollView, Image, TouchableOpacity } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import Card from '../../components/Card';
import { colors, radius, spacing, typography, iconSizes } from '../../theme';

export default function SambutanScreen({ route, navigation }) {
  const insets = useSafeAreaInsets();
  const { foto, nama, jabatan, sambutan } = route.params || {};

  const fotoSource = foto ? (typeof foto === 'string' ? { uri: foto } : foto) : null;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backButton}
          onPress={() => navigation.goBack()}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={iconSizes.md} color={colors.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Sambutan Lengkap</Text>
        <View style={styles.headerRightSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Card style={styles.contentCard}>
          {fotoSource ? (
            <View style={styles.portraitWrapper}>
              <Image
                source={fotoSource}
                style={styles.portraitImage}
                resizeMode="cover"
              />
            </View>
          ) : null}

          <View style={styles.metaContainer}>
            {nama ? <Text style={styles.nama}>{nama}</Text> : null}
            {jabatan ? <Text style={styles.jabatan}>{jabatan}</Text> : null}
          </View>

          <View style={styles.divider} />

          <Text style={styles.sambutanText}>
            {sambutan || 'Teks sambutan belum tersedia.'}
          </Text>
        </Card>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.surface,
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.base,
    paddingVertical: spacing.md,
    backgroundColor: colors.background,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderLight,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surface,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  headerRightSpacer: {
    width: 40,
  },
  scrollContent: {
    padding: spacing.base,
    paddingBottom: spacing.xxxl,
  },
  contentCard: {
    padding: spacing.lg,
  },
  portraitWrapper: {
    width: '100%',
    aspectRatio: 4 / 5,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: colors.surface,
    marginBottom: spacing.base,
  },
  portraitImage: {
    width: '100%',
    height: '100%',
  },
  metaContainer: {
    marginBottom: spacing.sm,
  },
  nama: {
    fontSize: typography.size.xl,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  jabatan: {
    fontSize: typography.size.sm,
    color: colors.primary,
    fontWeight: typography.weight.semibold,
    marginTop: 2,
  },
  divider: {
    height: 1,
    backgroundColor: colors.borderLight,
    marginVertical: spacing.md,
  },
  sambutanText: {
    fontSize: typography.size.base,
    color: colors.text,
    lineHeight: typography.lineHeight.relaxed,
    textAlign: 'justify',
  },
});

