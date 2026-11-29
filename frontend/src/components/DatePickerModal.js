import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Modal,
  TouchableOpacity,
  ScrollView,
  Dimensions,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radius, spacing, typography, iconSizes, shadows } from '../theme';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

export const NAMA_BULAN = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export const NAMA_HARI = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

function padZero(num) {
  return String(num).padStart(2, '0');
}

export function formatTanggalIndo(dateStr) {
  if (!dateStr) return '';
  try {
    const parts = String(dateStr).split('-');
    if (parts.length === 3) {
      const y = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10) - 1;
      const d = parseInt(parts[2], 10);
      if (!isNaN(y) && !isNaN(m) && !isNaN(d) && m >= 0 && m < 12) {
        return `${d} ${NAMA_BULAN[m]} ${y}`;
      }
    }
  } catch (e) {}
  return String(dateStr);
}

export default function DatePickerModal({
  visible = false,
  value = '',
  onSelect = () => {},
  onClose = () => {},
  title = 'Pilih Tanggal',
  minYear = 1960,
  maxYear = new Date().getFullYear() + 5,
}) {
  const today = useMemo(() => new Date(), []);
  const todayStr = useMemo(
    () => `${today.getFullYear()}-${padZero(today.getMonth() + 1)}-${padZero(today.getDate())}`,
    [today]
  );

  // Parsing initial value or default to today
  const parseInitialDate = () => {
    if (value && typeof value === 'string') {
      const parts = value.split('-');
      if (parts.length === 3) {
        const y = parseInt(parts[0], 10);
        const m = parseInt(parts[1], 10) - 1;
        const d = parseInt(parts[2], 10);
        if (!isNaN(y) && !isNaN(m) && !isNaN(d) && m >= 0 && m < 12) {
          return { year: y, month: m, date: d, str: value };
        }
      }
    }
    return {
      year: today.getFullYear(),
      month: today.getMonth(),
      date: today.getDate(),
      str: todayStr,
    };
  };

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [selectedDateStr, setSelectedDateStr] = useState(todayStr);

  // View modes: 'calendar' | 'month' | 'year'
  const [activeView, setActiveView] = useState('calendar');

  const yearScrollViewRef = useRef(null);

  // Sync state when modal becomes visible or value changes
  useEffect(() => {
    if (visible) {
      const init = parseInitialDate();
      setViewYear(init.year);
      setViewMonth(init.month);
      setSelectedDateStr(init.str);
      setActiveView('calendar');
    }
  }, [visible, value]);

  // List of years
  const yearsList = useMemo(() => {
    const list = [];
    for (let y = maxYear; y >= minYear; y--) {
      list.push(y);
    }
    return list;
  }, [minYear, maxYear]);

  // Calendar calculations
  const daysInMonth = useMemo(() => {
    return new Date(viewYear, viewMonth + 1, 0).getDate();
  }, [viewYear, viewMonth]);

  const startDayOfWeek = useMemo(() => {
    return new Date(viewYear, viewMonth, 1).getDay(); // 0 is Sunday
  }, [viewYear, viewMonth]);

  const daysInPrevMonth = useMemo(() => {
    return new Date(viewYear, viewMonth, 0).getDate();
  }, [viewYear, viewMonth]);

  // Month navigation
  const handlePrevMonth = () => {
    if (viewMonth === 0) {
      setViewYear((prev) => prev - 1);
      setViewMonth(11);
    } else {
      setViewMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((prev) => prev + 1);
      setViewMonth(0);
    } else {
      setViewMonth((prev) => prev + 1);
    }
  };

  // Day selection
  const handleSelectDay = (day) => {
    const newDateStr = `${viewYear}-${padZero(viewMonth + 1)}-${padZero(day)}`;
    setSelectedDateStr(newDateStr);
  };

  // Quick Today button
  const handlePickToday = () => {
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    setSelectedDateStr(todayStr);
    setActiveView('calendar');
  };

  // Confirm selection
  const handleConfirm = () => {
    if (selectedDateStr) {
      onSelect(selectedDateStr);
    }
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <TouchableOpacity
        style={styles.overlay}
        activeOpacity={1}
        onPress={onClose}
      >
        <TouchableOpacity
          style={styles.card}
          activeOpacity={1}
          onPress={(e) => {
            if (e && e.stopPropagation) e.stopPropagation();
          }}
        >
          {/* Header Dialog */}
          <View style={styles.header}>
            <View style={styles.headerTitleRow}>
              <View style={styles.headerIconWrapper}>
                <Ionicons name="calendar" size={iconSizes.sm} color={colors.primary} />
              </View>
              <Text style={styles.headerTitle}>{title}</Text>
            </View>
            <TouchableOpacity
              style={styles.closeBtn}
              onPress={onClose}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close" size={iconSizes.sm} color={colors.muted} />
            </TouchableOpacity>
          </View>

          {/* Current Selection Preview */}
          <View style={styles.previewBox}>
            <Text style={styles.previewLabel}>Tanggal Dipilih:</Text>
            <Text style={styles.previewValue}>
              {selectedDateStr ? formatTanggalIndo(selectedDateStr) : 'Belum dipilih'}
            </Text>
            {selectedDateStr ? (
              <Text style={styles.previewCode}>({selectedDateStr})</Text>
            ) : null}
          </View>

          {/* Selector Bar: [ < ] [ Bulan v ] [ Tahun v ] [ > ] */}
          <View style={styles.navBar}>
            <TouchableOpacity
              style={styles.navArrow}
              onPress={handlePrevMonth}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={20} color={colors.text} />
            </TouchableOpacity>

            <View style={styles.navDropdowns}>
              {/* Dropdown Bulan */}
              <TouchableOpacity
                style={[
                  styles.navPill,
                  activeView === 'month' ? styles.navPillActive : null,
                ]}
                onPress={() =>
                  setActiveView((prev) => (prev === 'month' ? 'calendar' : 'month'))
                }
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.navPillText,
                    activeView === 'month' ? styles.navPillTextActive : null,
                  ]}
                  numberOfLines={1}
                >
                  {NAMA_BULAN[viewMonth]}
                </Text>
                <Ionicons
                  name={activeView === 'month' ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={activeView === 'month' ? colors.primary : colors.muted}
                />
              </TouchableOpacity>

              {/* Dropdown Tahun */}
              <TouchableOpacity
                style={[
                  styles.navPill,
                  activeView === 'year' ? styles.navPillActive : null,
                ]}
                onPress={() =>
                  setActiveView((prev) => (prev === 'year' ? 'calendar' : 'year'))
                }
                activeOpacity={0.7}
              >
                <Text
                  style={[
                    styles.navPillText,
                    activeView === 'year' ? styles.navPillTextActive : null,
                  ]}
                >
                  {viewYear}
                </Text>
                <Ionicons
                  name={activeView === 'year' ? 'chevron-up' : 'chevron-down'}
                  size={14}
                  color={activeView === 'year' ? colors.primary : colors.muted}
                />
              </TouchableOpacity>
            </View>

            <TouchableOpacity
              style={styles.navArrow}
              onPress={handleNextMonth}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={20} color={colors.text} />
            </TouchableOpacity>
          </View>

          {/* MAIN VIEW CONTENT */}
          <View style={styles.viewContainer}>
            {/* 1. TAMPILAN BULAN PICKER */}
            {activeView === 'month' && (
              <View style={styles.monthsGrid}>
                {NAMA_BULAN.map((namaBulan, idx) => {
                  const isCurMonth = idx === viewMonth;
                  return (
                    <TouchableOpacity
                      key={namaBulan}
                      style={[
                        styles.monthCell,
                        isCurMonth ? styles.monthCellActive : null,
                      ]}
                      onPress={() => {
                        setViewMonth(idx);
                        setActiveView('calendar');
                      }}
                    >
                      <Text
                        style={[
                          styles.monthCellText,
                          isCurMonth ? styles.monthCellTextActive : null,
                        ]}
                      >
                        {namaBulan.substring(0, 3)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}

            {/* 2. TAMPILAN TAHUN PICKER */}
            {activeView === 'year' && (
              <ScrollView
                ref={yearScrollViewRef}
                style={styles.yearsScrollView}
                contentContainerStyle={styles.yearsGrid}
                showsVerticalScrollIndicator={true}
              >
                {yearsList.map((y) => {
                  const isCurYear = y === viewYear;
                  return (
                    <TouchableOpacity
                      key={y}
                      style={[
                        styles.yearCell,
                        isCurYear ? styles.yearCellActive : null,
                      ]}
                      onPress={() => {
                        setViewYear(y);
                        setActiveView('calendar');
                      }}
                    >
                      <Text
                        style={[
                          styles.yearCellText,
                          isCurYear ? styles.yearCellTextActive : null,
                        ]}
                      >
                        {y}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {/* 3. TAMPILAN KALENDER UTAMA */}
            {activeView === 'calendar' && (
              <View style={styles.calendarContainer}>
                {/* Header Nama Hari */}
                <View style={styles.daysHeaderRow}>
                  {NAMA_HARI.map((dayName, idx) => (
                    <View key={dayName} style={styles.dayHeaderCell}>
                      <Text
                        style={[
                          styles.dayHeaderText,
                          idx === 0 ? styles.sundayText : null,
                        ]}
                      >
                        {dayName}
                      </Text>
                    </View>
                  ))}
                </View>

                {/* Grid Tanggal */}
                <View style={styles.daysGrid}>
                  {/* Hari dari bulan sebelumnya (dimmed) */}
                  {Array.from({ length: startDayOfWeek }).map((_, i) => {
                    const prevDayNum = daysInPrevMonth - startDayOfWeek + 1 + i;
                    return (
                      <View key={`prev-${i}`} style={styles.dayCell}>
                        <Text style={styles.dayTextDimmed}>{prevDayNum}</Text>
                      </View>
                    );
                  })}

                  {/* Hari bulan ini */}
                  {Array.from({ length: daysInMonth }).map((_, i) => {
                    const day = i + 1;
                    const thisDateStr = `${viewYear}-${padZero(viewMonth + 1)}-${padZero(day)}`;
                    const isSelected = selectedDateStr === thisDateStr;
                    const isToday = todayStr === thisDateStr;
                    const dayOfWeek = (startDayOfWeek + i) % 7;
                    const isSunday = dayOfWeek === 0;

                    return (
                      <TouchableOpacity
                        key={`day-${day}`}
                        style={[
                          styles.dayCell,
                          isSelected ? styles.dayCellSelected : null,
                          isToday && !isSelected ? styles.dayCellToday : null,
                        ]}
                        onPress={() => handleSelectDay(day)}
                        activeOpacity={0.6}
                      >
                        <Text
                          style={[
                            styles.dayText,
                            isSunday ? styles.sundayText : null,
                            isToday && !isSelected ? styles.dayTextToday : null,
                            isSelected ? styles.dayTextSelected : null,
                          ]}
                        >
                          {day}
                        </Text>
                        {isToday && !isSelected ? (
                          <View style={styles.todayDot} />
                        ) : null}
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>
            )}
          </View>

          {/* Footer Actions */}
          <View style={styles.footer}>
            <TouchableOpacity
              style={styles.todayButton}
              onPress={handlePickToday}
              activeOpacity={0.7}
            >
              <Ionicons name="today-outline" size={16} color={colors.primary} />
              <Text style={styles.todayButtonText}>Hari Ini</Text>
            </TouchableOpacity>

            <View style={styles.footerButtonsRight}>
              <TouchableOpacity
                style={styles.cancelButton}
                onPress={onClose}
                activeOpacity={0.7}
              >
                <Text style={styles.cancelButtonText}>Batal</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.confirmButton}
                onPress={handleConfirm}
                activeOpacity={0.8}
              >
                <Text style={styles.confirmButtonText}>Terapkan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </TouchableOpacity>
      </TouchableOpacity>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.md,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.surfaceCard || colors.white,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.lg,
    zIndex: 1000,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },
  headerTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  headerIconWrapper: {
    width: 32,
    height: 32,
    borderRadius: radius.full,
    backgroundColor: colors.surfaceAlt,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  headerTitle: {
    fontSize: typography.size.md,
    fontWeight: typography.weight.bold,
    color: colors.text,
  },
  closeBtn: {
    padding: 4,
  },
  previewBox: {
    backgroundColor: colors.surfaceAlt,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.xs + 2,
    marginBottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
  },
  previewLabel: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.regular,
    color: colors.muted,
    marginRight: spacing.xs,
  },
  previewValue: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.primary,
    marginRight: spacing.xs,
  },
  previewCode: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.regular,
    color: colors.muted,
  },
  navBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.md,
    backgroundColor: colors.surface,
    borderRadius: radius.lg,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.xs,
  },
  navArrow: {
    width: 36,
    height: 36,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceCard || colors.white,
  },
  navDropdowns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  navPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.surfaceCard || colors.white,
    paddingHorizontal: spacing.sm + 2,
    paddingVertical: spacing.xs + 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 4,
  },
  navPillActive: {
    borderColor: colors.primary,
    backgroundColor: colors.surfaceAlt,
  },
  navPillText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.semibold,
    color: colors.text,
  },
  navPillTextActive: {
    color: colors.primary,
  },
  viewContainer: {
    minHeight: 250,
    justifyContent: 'center',
  },
  calendarContainer: {
    width: '100%',
  },
  daysHeaderRow: {
    flexDirection: 'row',
    marginBottom: spacing.xs,
  },
  dayHeaderCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 4,
  },
  dayHeaderText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.bold,
    color: colors.muted,
  },
  sundayText: {
    color: colors.danger,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.28%',
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 2,
    borderRadius: radius.full,
    position: 'relative',
  },
  dayCellSelected: {
    backgroundColor: colors.primary,
  },
  dayCellToday: {
    borderWidth: 1,
    borderColor: colors.primary,
  },
  dayText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  dayTextSelected: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  dayTextToday: {
    color: colors.primary,
    fontWeight: typography.weight.bold,
  },
  dayTextDimmed: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.regular,
    color: colors.border,
  },
  todayDot: {
    position: 'absolute',
    bottom: 3,
    width: 4,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  monthsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.sm,
    justifyContent: 'space-between',
    paddingVertical: spacing.sm,
  },
  monthCell: {
    width: '30%',
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceCard || colors.white,
  },
  monthCellActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  monthCellText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  monthCellTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  yearsScrollView: {
    maxHeight: 250,
  },
  yearsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: spacing.xs,
    justifyContent: 'space-between',
    paddingVertical: spacing.xs,
  },
  yearCell: {
    width: '23%',
    paddingVertical: spacing.sm - 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.surfaceCard || colors.white,
  },
  yearCellActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  yearCellText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.medium,
    color: colors.text,
  },
  yearCellTextActive: {
    color: colors.white,
    fontWeight: typography.weight.bold,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: spacing.md,
    paddingTop: spacing.md,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  todayButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingVertical: spacing.xs,
    paddingHorizontal: spacing.xs,
  },
  todayButtonText: {
    fontSize: typography.size.xs,
    fontWeight: typography.weight.semibold,
    color: colors.primary,
  },
  footerButtonsRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  cancelButton: {
    paddingVertical: spacing.xs + 4,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  cancelButtonText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.medium,
    color: colors.muted,
  },
  confirmButton: {
    backgroundColor: colors.primary,
    paddingVertical: spacing.xs + 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radius.md,
  },
  confirmButtonText: {
    fontSize: typography.size.sm,
    fontWeight: typography.weight.bold,
    color: colors.white,
  },
});
