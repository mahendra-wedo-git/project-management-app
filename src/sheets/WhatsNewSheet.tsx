import React from 'react';
import { Modal, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { X } from 'lucide-react-native';
import Markdown from 'react-native-markdown-display';
import { useAppSelector, useTheme } from '../store/hooks';
import { CustomText } from '../components/CustomText';
import { EmptyState } from '../components/EmptyState';
import { formatShortDate } from '../utils/timeManager';

interface WhatsNewSheetProps {
  visible: boolean;
  onClose: () => void;
}

export const WhatsNewSheet: React.FC<WhatsNewSheetProps> = ({ visible, onClose }) => {
  const theme = useTheme();
  const releaseNotes = useAppSelector(s => s.config.releaseNotes);

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={[styles.safe, { backgroundColor: theme.primaryBackgroundDefaultColor }]}>
        <View style={[styles.header, { borderBottomColor: theme.borderSubtle01Color }]}>
          <CustomText variant="H5" weight="Semibold">
            Product Updates
          </CustomText>
          <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
            <X size={22} color={theme.primaryTextColor} />
          </TouchableOpacity>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {!releaseNotes || releaseNotes.length === 0 ? (
            <EmptyState
              title="No release notes available"
              description="Release highlights and changelog updates will appear here."
            />
          ) : (
            releaseNotes.map((note: any, idx: number) => (
              <View
                key={note.id || String(idx)}
                style={[
                  styles.noteCard,
                  {
                    backgroundColor: theme.secondaryBackgroundDefaultColor,
                    borderColor: theme.borderSubtle01Color,
                  },
                ]}>
                <View style={styles.noteHeader}>
                  <View
                    style={[
                      styles.versionChip,
                      { backgroundColor: theme.primaryBackgroundSelectedColour },
                    ]}>
                    <CustomText variant="Small" weight="Semibold" color={theme.primaryColour}>
                      {note.name || note.tag_name || 'Release'}
                    </CustomText>
                  </View>
                  {note.published_at ? (
                    <CustomText variant="XSmall" color={theme.placeholderTextColor}>
                      {formatShortDate(note.published_at)}
                    </CustomText>
                  ) : null}
                </View>

                <Markdown
                  style={{
                    body: { color: theme.primaryTextColor, fontSize: 14 },
                    heading1: { color: theme.primaryTextColor },
                    heading2: { color: theme.primaryTextColor },
                    code_inline: {
                      backgroundColor: theme.primaryBackgroundDefaultColor,
                      color: theme.primaryColour,
                    },
                  }}>
                  {String(note.body || note.description || '')}
                </Markdown>
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  closeBtn: { padding: 4 },
  content: { padding: 16, gap: 14, flexGrow: 1 },
  noteCard: { padding: 14, borderRadius: 10, borderWidth: 1, gap: 8 },
  noteHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  versionChip: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12 },
});
