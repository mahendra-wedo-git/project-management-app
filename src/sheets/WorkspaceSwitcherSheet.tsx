import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Check, Plus } from 'lucide-react-native';
import { AnimatedScalePressable } from '../components/AnimatedListPrimitives';
import { MemberAvatar } from '../components/Avatar';
import { AppBottomSheet } from '../components/AppBottomSheet';
import { CustomText } from '../components/CustomText';
import { switchActiveWorkspace } from '../store/bootstrap';
import { useAppDispatch, useAppSelector, useTheme } from '../store/hooks';
import type { WorkspaceModel } from '../types/models';

interface WorkspaceSwitcherSheetProps {
  visible: boolean;
  onClose: () => void;
  onCreateWorkspace: () => void;
}

export const WorkspaceSwitcherSheet: React.FC<WorkspaceSwitcherSheetProps> = ({
  visible,
  onClose,
  onCreateWorkspace,
}) => {
  const dispatch = useAppDispatch();
  const theme = useTheme();
  const workspaces = useAppSelector(s => s.workspace.workspaces);
  const selectedWorkspace = useAppSelector(s => s.workspace.selectedWorkspace);

  const handleSelect = (ws: WorkspaceModel) => {
    onClose();
    if (ws.id === selectedWorkspace.id) return;
    dispatch(switchActiveWorkspace(ws));
  };

  return (
    <AppBottomSheet
      visible={visible}
      onClose={onClose}
      title="Workspace"
      snapPoints={['55%', '80%']}>
      {workspaces.map((ws, index) => {
        const isSelected = ws.id === selectedWorkspace.id;
        return (
          <AnimatedScalePressable
            key={ws.id}
            scaleTo={0.98}
            onPress={() => handleSelect(ws)}
            style={styles.row}>
            <View style={styles.leftRow}>
              <MemberAvatar
                avatar={ws.logo}
                name={ws.name}
                size={36}
                index={index}
                style={styles.logo}
              />
              <CustomText
                variant="Medium"
                weight={isSelected ? 'Semibold' : 'Regular'}
                color={theme.primaryTextColor}>
                {ws.name}
              </CustomText>
            </View>
            {isSelected ? (
              <Check size={20} color={theme.primaryColour} />
            ) : null}
          </AnimatedScalePressable>
        );
      })}

      <AnimatedScalePressable
        scaleTo={0.98}
        onPress={() => {
          onClose();
          onCreateWorkspace();
        }}
        style={[
          styles.createRow,
          { borderTopColor: theme.borderSubtle01Color },
        ]}>
        <Plus size={20} color={theme.primaryColour} />
        <CustomText
          variant="Medium"
          weight="Medium"
          color={theme.primaryColour}
          style={styles.ml10}>
          Create Workspace
        </CustomText>
      </AnimatedScalePressable>
    </AppBottomSheet>
  );
};

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 10,
  },
  leftRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  logo: {
    width: 36,
    height: 36,
    borderRadius: 6,
    marginRight: 12,
  },
  createRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    marginTop: 8,
    borderTopWidth: 1,
  },
  ml10: {
    marginLeft: 10,
  },
});
