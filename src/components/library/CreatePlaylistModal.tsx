import React, { useState } from 'react';
import {
  View,
  Text,
  Modal,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import Colors, { Radii } from '../../constants/Colors';
import { useLibrary } from '../../context/LibraryContext';
import { usePreferences } from '../../context/PreferencesContext';
import { GlassSurface } from '../common/GlassSurface';

interface CreatePlaylistModalProps {
  visible: boolean;
  onClose: () => void;
  onCreated?: (playlistId: string) => void;
}

export const CreatePlaylistModal: React.FC<CreatePlaylistModalProps> = ({
  visible,
  onClose,
  onCreated,
}) => {
  const { createPlaylist } = useLibrary();
  const { theme } = usePreferences();
  const [name, setName] = useState('');

  const handleCreate = async () => {
    if (!name.trim()) return;
    const pl = await createPlaylist(name.trim());
    setName('');
    onClose();
    if (onCreated) {
      onCreated(pl.id);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <GlassSurface style={styles.dialog} borderRadius={24} intensity={55} strong>
          <Text style={[styles.eyebrow, { color: theme.textSubdued }]}>NEW PLAYLIST</Text>
          <Text style={[styles.title, { color: theme.text }]}>Name your playlist</Text>

          <TextInput
            style={[
              styles.input,
              {
                color: theme.text,
                backgroundColor: theme.cardSurface,
                borderColor: theme.border,
              },
            ]}
            value={name}
            onChangeText={setName}
            placeholder="Late Night Drives..."
            placeholderTextColor={theme.textSubdued}
            autoFocus
            selectTextOnFocus
            returnKeyType="done"
            onSubmitEditing={handleCreate}
          />

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.btn, { backgroundColor: theme.cardSurface }]}
              onPress={() => {
                setName('');
                onClose();
              }}
            >
              <Text style={[styles.cancelBtnText, { color: theme.textSecondary }]}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.btn,
                { backgroundColor: theme.accent },
                !name.trim() && styles.disabledBtn,
              ]}
              onPress={handleCreate}
              disabled={!name.trim()}
            >
              <Text style={[styles.createBtnText, { color: theme.onAccent }]}>Create</Text>
            </TouchableOpacity>
          </View>
        </GlassSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.76)',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  dialog: {
    width: '100%',
    padding: 24,
    alignItems: 'center',
  },
  eyebrow: {
    color: Colors.primaryLight,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.4,
    marginBottom: 4,
  },
  title: {
    color: Colors.text,
    fontSize: 20,
    fontWeight: '800',
    letterSpacing: -0.4,
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: Colors.glassSpecular,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 13,
    color: Colors.text,
    fontSize: 15.5,
    fontWeight: '600',
    marginBottom: 22,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    width: '100%',
    gap: 10,
  },
  btn: {
    paddingVertical: 11,
    paddingHorizontal: 22,
    borderRadius: Radii.pill,
  },
  cancelBtn: {
    backgroundColor: Colors.glassSurface,
  },
  cancelBtnText: {
    color: Colors.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  createBtn: {
    backgroundColor: '#FFFFFF',
  },
  disabledBtn: {
    opacity: 0.4,
  },
  createBtnText: {
    color: '#0A0A0C',
    fontSize: 14,
    fontWeight: '700',
  },
});
