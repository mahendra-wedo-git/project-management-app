import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Modal,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ArrowLeft, X } from 'lucide-react-native';
import { ImageAssets } from '../assets';
import { CustomText } from '../components/CustomText';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import {
  clearGlobalSearch,
  performGlobalSearch,
} from '../store/slices/workspaceSlice';
import { StateEnum } from '../types/enums';

interface GlobalSearchSheetProps {
  visible: boolean;
  onClose: () => void;
  onNavigateIssue: (projectId: string, issueId: string, title: string) => void;
  onNavigateProject: (projectId: string) => void;
  onNavigateCycle: (projectId: string, cycleId: string, name: string) => void;
  onNavigateModule: (projectId: string, moduleId: string, name: string) => void;
  onNavigateView: (projectId: string, viewId: string, name: string) => void;
  onNavigatePage: (projectId: string, pageId: string, name: string) => void;
}

export const GlobalSearchSheet: React.FC<GlobalSearchSheetProps> = ({
  visible,
  onClose,
  onNavigateIssue,
  onNavigateProject,
  onNavigateCycle,
  onNavigateModule,
  onNavigateView,
  onNavigatePage,
}) => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const slug = useAppSelector(s => s.workspace.selectedWorkspace.slug);
  const results = useAppSelector(s => s.workspace.globalSearchResults);
  const searchState = useAppSelector(s => s.workspace.globalSearchState);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!visible) {
      setQuery('');
      dispatch(clearGlobalSearch());
    }
  }, [visible, dispatch]);

  useEffect(() => {
    if (!visible) return;
    const trimmed = query.trim();
    if (!trimmed) {
      dispatch(clearGlobalSearch());
      return;
    }
    const timer = setTimeout(() => {
      if (slug) {
        dispatch(performGlobalSearch({ slug, query: trimmed }));
      }
    }, 500);
    return () => clearTimeout(timer);
  }, [query, slug, visible, dispatch]);

  const hasResults =
    results.issue.length > 0 ||
    results.project.length > 0 ||
    results.cycle.length > 0 ||
    results.module.length > 0 ||
    results.issue_view.length > 0 ||
    results.page.length > 0;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView
        style={[
          styles.root,
          { backgroundColor: theme.primaryBackgroundDefaultColor },
        ]}>
        <View style={styles.searchBarRow}>
          <TouchableOpacity onPress={onClose} style={styles.backBtn}>
            <ArrowLeft size={22} color={theme.placeholderTextColor} />
          </TouchableOpacity>
          <View
            style={[
              styles.inputWrap,
              {
                backgroundColor: theme.tertiaryBackgroundDefaultColor,
                borderColor: theme.borderSubtle01Color,
              },
            ]}>
            <TextInput
              value={query}
              onChangeText={setQuery}
              autoFocus
              placeholder="Search for anything..."
              placeholderTextColor={theme.placeholderTextColor}
              style={[styles.input, { color: theme.primaryTextColor }]}
            />
            {query.length > 0 ? (
              <TouchableOpacity
                onPress={() => {
                  setQuery('');
                  dispatch(clearGlobalSearch());
                }}>
                <X size={18} color={theme.placeholderTextColor} />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        {searchState === StateEnum.loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color={theme.primaryColour} />
          </View>
        ) : (
          <ScrollView contentContainerStyle={styles.scroll}>
            {!query.trim() ? (
              <CustomText
                variant="Small"
                color={theme.placeholderTextColor}
                textAlign="center"
                style={styles.hint}>
                Type to search issues, projects, cycles, modules, views, and pages.
              </CustomText>
            ) : !hasResults && searchState === StateEnum.success ? (
              <CustomText
                variant="Small"
                color={theme.placeholderTextColor}
                textAlign="center"
                style={styles.hint}>
                No results found for "{query}".
              </CustomText>
            ) : null}

            {results.issue.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  ISSUES
                </CustomText>
                {results.issue.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigateIssue(
                        item.project_id,
                        item.id,
                        `${item.project__identifier}-${item.sequence_id}`,
                      );
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.issue}
                      style={styles.icon}
                    />
                    <View style={styles.flex1}>
                      <CustomText variant="Small" weight="Medium" numberOfLines={1}>
                        {item.name}
                      </CustomText>
                      <CustomText
                        variant="XSmall"
                        color={theme.placeholderTextColor}>
                        {`${item.project__identifier}-${item.sequence_id}`}
                      </CustomText>
                    </View>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.project.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  PROJECTS
                </CustomText>
                {results.project.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigateProject(item.id);
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.project}
                      style={styles.icon}
                    />
                    <CustomText variant="Small" weight="Medium" style={styles.flex1}>
                      {item.name}
                    </CustomText>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.cycle.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  CYCLES
                </CustomText>
                {results.cycle.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigateCycle(item.project_id, item.id, item.name);
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.cycle}
                      style={styles.icon}
                    />
                    <CustomText variant="Small" weight="Medium" style={styles.flex1}>
                      {item.name}
                    </CustomText>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.module.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  MODULES
                </CustomText>
                {results.module.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigateModule(item.project_id, item.id, item.name);
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.module}
                      style={styles.icon}
                    />
                    <CustomText variant="Small" weight="Medium" style={styles.flex1}>
                      {item.name}
                    </CustomText>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.issue_view.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  VIEWS
                </CustomText>
                {results.issue_view.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigateView(item.project_id, item.id, item.name);
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.view}
                      style={styles.icon}
                    />
                    <CustomText variant="Small" weight="Medium" style={styles.flex1}>
                      {item.name}
                    </CustomText>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}

            {results.page.length > 0 ? (
              <View style={styles.section}>
                <CustomText
                  variant="XSmall"
                  weight="Semibold"
                  color={theme.placeholderTextColor}
                  style={styles.sectionTitle}>
                  PAGES
                </CustomText>
                {results.page.map(item => (
                  <TouchableOpacity
                    key={item.id}
                    onPress={() => {
                      onClose();
                      onNavigatePage(item.project_id, item.id, item.name);
                    }}
                    style={[
                      styles.resultRow,
                      { borderBottomColor: theme.borderSubtle01Color },
                    ]}>
                    <Image
                      source={ImageAssets.globalSearch.page}
                      style={styles.icon}
                    />
                    <CustomText variant="Small" weight="Medium" style={styles.flex1}>
                      {item.name}
                    </CustomText>
                  </TouchableOpacity>
                ))}
              </View>
            ) : null}
          </ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  searchBarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  backBtn: { paddingRight: 10 },
  inputWrap: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 6,
    paddingHorizontal: 12,
    height: 44,
  },
  input: {
    flex: 1,
    fontSize: 14,
    paddingVertical: 0,
    textAlignVertical: 'center',
    includeFontPadding: false,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 32,
  },
  hint: { marginTop: 48 },
  section: { marginTop: 18 },
  sectionTitle: { marginBottom: 8 },
  resultRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
  },
  icon: {
    width: 20,
    height: 20,
    marginRight: 12,
  },
  flex1: { flex: 1 },
});
