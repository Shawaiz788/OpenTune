/**
 * ImportPlaylistModal — Import playlists from:
 * 1. Public Spotify Playlist / Album URLs (no API key or login required!)
 * 2. YouTube / YouTube Music Playlist URLs
 * 3. Plain-text Tracklists / CSV / M3U
 */
import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Download, FileText, Link2, Sparkles, X } from 'lucide-react-native';
import { usePreferences } from '../../context/PreferencesContext';
import { useLibrary } from '../../context/LibraryContext';
import {
  ImportProgress,
  PlaylistImportService,
} from '../../services/playlist-import';
import { GlassSurface } from '../common/GlassSurface';

interface ImportPlaylistModalProps {
  visible: boolean;
  initialUrl?: string;
  onClose: () => void;
  onImported?: (playlistId: string) => void;
}

export const ImportPlaylistModal: React.FC<ImportPlaylistModalProps> = ({
  visible,
  initialUrl = '',
  onClose,
  onImported,
}) => {
  const { theme } = usePreferences();
  const { createPlaylist } = useLibrary();

  const [mode, setMode] = useState<'url' | 'text'>('url');
  const [urlInput, setUrlInput] = useState(initialUrl);
  const [textName, setTextName] = useState('');
  const [textBody, setTextBody] = useState('');
  const [importing, setImporting] = useState(false);
  const [progress, setProgress] = useState<ImportProgress | null>(null);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (initialUrl) {
      setUrlInput(initialUrl);
      setMode('url');
    }
  }, [initialUrl]);

  const handleClose = () => {
    if (importing) return;
    setError(null);
    setProgress(null);
    onClose();
  };

  const handleImport = async () => {
    setError(null);
    setImporting(true);
    setProgress({ stage: 'fetching', current: 0, total: 1 });

    try {
      const result =
        mode === 'url'
          ? await PlaylistImportService.importFromUrl(urlInput, setProgress)
          : await PlaylistImportService.importFromText(textName, textBody, setProgress);

      if (result.tracks.length === 0) {
        throw new Error('Could not match any playable songs from that source.');
      }

      const saved = await createPlaylist(
        result.title,
        result.description,
        result.tracks,
        result.thumbnail
      );

      setUrlInput('');
      setTextName('');
      setTextBody('');
      setProgress(null);
      setImporting(false);
      onClose();
      onImported?.(saved.id);
    } catch (err: any) {
      setError(err?.message || 'Import failed. Please check the link and try again.');
      setImporting(false);
    }
  };

  const progressRatio =
    progress && progress.total > 0 ? Math.min(1, progress.current / progress.total) : 0;

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={handleClose} />

        <GlassSurface
          style={styles.sheet}
          borderRadius={Math.max(20, theme.cardRadius)}
          strong
        >
          <View style={styles.handleBar} />

          <View style={styles.header}>
            <View>
              <Text style={[styles.eyebrow, { color: theme.accent }]}>PLAYLIST TRANSFER</Text>
              <Text style={[styles.title, { color: theme.text }]}>Import Playlist</Text>
            </View>
            <TouchableOpacity
              onPress={handleClose}
              style={[styles.closeBtn, { backgroundColor: theme.cardSurface }]}
              disabled={importing}
            >
              <X size={18} color={theme.text} />
            </TouchableOpacity>
          </View>

          {/* Mode Switcher */}
          <View
            style={[
              styles.tabsRow,
              { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
            ]}
          >
            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'url' && { backgroundColor: theme.accent },
              ]}
              onPress={() => setMode('url')}
              disabled={importing}
            >
              <Link2 size={14} color={mode === 'url' ? theme.onAccent : theme.textSecondary} />
              <Text
                style={[
                  styles.tabText,
                  { color: mode === 'url' ? theme.onAccent : theme.textSecondary },
                ]}
              >
                Spotify / YT Link
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.tabBtn,
                mode === 'text' && { backgroundColor: theme.accent },
              ]}
              onPress={() => setMode('text')}
              disabled={importing}
            >
              <FileText
                size={14}
                color={mode === 'text' ? theme.onAccent : theme.textSecondary}
              />
              <Text
                style={[
                  styles.tabText,
                  { color: mode === 'text' ? theme.onAccent : theme.textSecondary },
                ]}
              >
                Tracklist / M3U
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            style={styles.body}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          >
            {mode === 'url' ? (
              <>
                <Text style={[styles.helper, { color: theme.textSecondary }]}>
                  Paste any public <Text style={{ color: theme.text, fontWeight: '700' }}>Spotify playlist or album</Text> URL
                  or <Text style={{ color: theme.text, fontWeight: '700' }}>YouTube Music playlist</Text> link. No login required.
                </Text>

                <TextInput
                  style={[
                    styles.input,
                    {
                      color: theme.text,
                      backgroundColor: theme.cardSurface,
                      borderColor: theme.border,
                      borderRadius: theme.tileRadius,
                    },
                  ]}
                  value={urlInput}
                  onChangeText={setUrlInput}
                  placeholder="https://open.spotify.com/playlist/..."
                  placeholderTextColor={theme.textSubdued}
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!importing}
                />

                {/* Quick Example Demo Pill */}
                <TouchableOpacity
                  style={[
                    styles.samplePill,
                    { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
                  ]}
                  onPress={() =>
                    setUrlInput('https://open.spotify.com/playlist/37i9dQZF1DXcBWIGoYBM5M')
                  }
                  disabled={importing}
                >
                  <Sparkles size={13} color={theme.accent} />
                  <Text style={[styles.samplePillText, { color: theme.textSecondary }]}>
                    Try Spotify &quot;Today&apos;s Top Hits&quot; sample
                  </Text>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.helper, { color: theme.textSecondary }]}>
                  Paste songs (one per line, e.g.{' '}
                  <Text style={{ color: theme.text, fontWeight: '600' }}>
                    The Weeknd - Blinding Lights
                  </Text>
                  ) or M3U / CSV contents.
                </Text>

                <TextInput
                  style={[
                    styles.input,
                    {
                      color: theme.text,
                      backgroundColor: theme.cardSurface,
                      borderColor: theme.border,
                      borderRadius: theme.tileRadius,
                      marginBottom: 10,
                    },
                  ]}
                  value={textName}
                  onChangeText={setTextName}
                  placeholder="Playlist name (e.g. Roadtrip Mix)"
                  placeholderTextColor={theme.textSubdued}
                  editable={!importing}
                />

                <TextInput
                  style={[
                    styles.input,
                    styles.multilineInput,
                    {
                      color: theme.text,
                      backgroundColor: theme.cardSurface,
                      borderColor: theme.border,
                      borderRadius: theme.tileRadius,
                    },
                  ]}
                  value={textBody}
                  onChangeText={setTextBody}
                  placeholder={'Daft Punk - Instant Crush\nM83 - Midnight City\nTame Impala - Let It Happen'}
                  placeholderTextColor={theme.textSubdued}
                  multiline
                  textAlignVertical="top"
                  editable={!importing}
                />
              </>
            )}

            {importing && progress && (
              <View
                style={[
                  styles.progressBox,
                  { backgroundColor: theme.surfaceSubtle, borderColor: theme.border },
                ]}
              >
                <View style={styles.progressHeader}>
                  <ActivityIndicator size="small" color={theme.accent} />
                  <Text style={[styles.progressLabel, { color: theme.text }]}>
                    {progress.stage === 'fetching'
                      ? 'Reading playlist metadata...'
                      : `Matching tracks (${progress.current}/${progress.total})`}
                  </Text>
                </View>
                {progress.currentTrackTitle ? (
                  <Text
                    style={[styles.progressTrack, { color: theme.textSecondary }]}
                    numberOfLines={1}
                  >
                    {progress.currentTrackTitle}
                  </Text>
                ) : null}
                <View style={[styles.barTrack, { backgroundColor: theme.border }]}>
                  <View
                    style={[
                      styles.barFill,
                      { width: `${Math.max(8, progressRatio * 100)}%`, backgroundColor: theme.accent },
                    ]}
                  />
                </View>
              </View>
            )}

            {error && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{error}</Text>
              </View>
            )}

            <TouchableOpacity
              style={[
                styles.importBtn,
                { backgroundColor: theme.accent },
                (importing ||
                  (mode === 'url' ? !urlInput.trim() : !textBody.trim())) && {
                  opacity: 0.45,
                },
              ]}
              onPress={handleImport}
              disabled={
                importing || (mode === 'url' ? !urlInput.trim() : !textBody.trim())
              }
              activeOpacity={0.82}
            >
              <Download size={17} color={theme.onAccent} />
              <Text style={[styles.importBtnText, { color: theme.onAccent }]}>
                {importing ? 'Importing...' : 'Import to Library'}
              </Text>
            </TouchableOpacity>
          </ScrollView>
        </GlassSurface>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.72)',
    justifyContent: 'flex-end',
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
    maxHeight: '84%',
    paddingBottom: 28,
  },
  handleBar: {
    width: 38,
    height: 4,
    borderRadius: 2,
    backgroundColor: 'rgba(255, 255, 255, 0.28)',
    alignSelf: 'center',
    marginTop: 10,
    marginBottom: 8,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 1.3,
    marginBottom: 2,
  },
  title: {
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.6,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabsRow: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginBottom: 14,
    padding: 3,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 9,
    borderRadius: 11,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '700',
  },
  body: {
    paddingHorizontal: 20,
  },
  helper: {
    fontSize: 13.5,
    lineHeight: 19,
    marginBottom: 14,
  },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 13,
    fontSize: 14.5,
    fontWeight: '500',
  },
  multilineInput: {
    minHeight: 110,
  },
  samplePill: {
    marginTop: 10,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    borderWidth: StyleSheet.hairlineWidth,
  },
  samplePillText: {
    fontSize: 12,
    fontWeight: '600',
  },
  progressBox: {
    marginTop: 14,
    padding: 14,
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
  },
  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  progressLabel: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  progressTrack: {
    fontSize: 12,
    marginBottom: 8,
  },
  barTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 3,
  },
  errorBox: {
    marginTop: 12,
    padding: 12,
    borderRadius: 12,
    backgroundColor: 'rgba(239, 68, 68, 0.16)',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: 'rgba(239, 68, 68, 0.4)',
  },
  errorText: {
    color: '#FCA5A5',
    fontSize: 13,
    fontWeight: '600',
  },
  importBtn: {
    marginTop: 18,
    marginBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 999,
  },
  importBtnText: {
    fontSize: 15,
    fontWeight: '700',
  },
});
