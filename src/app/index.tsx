import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import {
  Animated as RNAnimated,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Spacing } from '@/constants/theme';
import { useTheme } from '@/hooks/use-theme';

const STORAGE_KEY = 'todos';

type Priority = 'urgent' | 'medium' | 'low';
type Todo = { id: string; text: string; done: boolean; priority: Priority };

const priorityColors: Record<Priority, string> = {
  urgent: '#E5484D',
  medium: '#F5A623',
  low: '#2DA44E',
};

const nextPriority: Record<Priority, Priority> = {
  urgent: 'medium',
  medium: 'low',
  low: 'urgent',
};

/** Row that springs in from above on mount. */
function TodoRow({
  item,
  onToggle,
  onDelete,
  onCyclePriority,
}: {
  item: Todo;
  onToggle: (id: string) => void;
  onDelete: (id: string) => void;
  onCyclePriority: (id: string) => void;
}) {
  const theme = useTheme();
  const progress = useRef(new RNAnimated.Value(0)).current;

  useEffect(() => {
    RNAnimated.spring(progress, { toValue: 1, useNativeDriver: true, friction: 6 }).start();
  }, [progress]);

  return (
    <RNAnimated.View
      style={[
        styles.row,
        { backgroundColor: theme.backgroundElement },
        {
          opacity: progress,
          transform: [{ translateY: progress.interpolate({ inputRange: [0, 1], outputRange: [-16, 0] }) }],
        },
      ]}
    >
      <Pressable
        hitSlop={8}
        onPress={() => onCyclePriority(item.id)}
        style={[styles.priorityChip, { backgroundColor: priorityColors[item.priority] }]}
        accessibilityRole="button"
        accessibilityLabel={`Priority ${item.priority}, tap to change`}
      />
      <Pressable
        style={[styles.rowMain, item.done && styles.rowMainDone]}
        onPress={() => onToggle(item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: item.done }}
        accessibilityLabel={`Toggle "${item.text}"`}
      >
        <View
          style={[styles.checkbox, item.done && styles.checkboxDone]}
          accessibilityElementsHidden
        />
        <ThemedText
          themeColor={item.done ? 'textSecondary' : 'text'}
          style={item.done && styles.textDone}
        >
          {item.text}
        </ThemedText>
      </Pressable>
      <Pressable
        hitSlop={8}
        onPress={() => onDelete(item.id)}
        style={styles.delete}
        accessibilityLabel={`Delete "${item.text}"`}
      >
        <ThemedText type="small" themeColor="textSecondary">
          ✕
        </ThemedText>
      </Pressable>
    </RNAnimated.View>
  );
}

export default function TodoScreen() {
  const theme = useTheme();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [input, setInput] = useState('');
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((json) =>
        json &&
        setTodos(
          (JSON.parse(json) as Todo[]).map((t) => ({ ...t, priority: t.priority ?? 'medium' })),
        ),
      )
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, []);

  useEffect(() => {
    if (loaded) AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(todos)).catch(() => {});
  }, [todos, loaded]);

  const addTodo = () => {
    const text = input.trim();
    if (!text) return;
    setTodos((prev) => [
      { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, text, done: false, priority: 'medium' },
      ...prev,
    ]);
    setInput('');
  };

  return (
    <ThemedView style={styles.container}>
      <SafeAreaView style={styles.safeArea}>
        <View style={styles.headerRow}>
          <ThemedText type="subtitle">Todos</ThemedText>
          {todos.length > 0 && (
            <ThemedText type="small" themeColor="textSecondary">
              {todos.filter((t) => t.done).length}/{todos.length} completed
            </ThemedText>
          )}
        </View>

        <View style={styles.legendRow} accessibilityLabel="Priority legend">
          {(Object.keys(priorityColors) as Priority[]).map((p) => (
            <View key={p} style={styles.legendItem}>
              <View style={[styles.legendChip, { backgroundColor: priorityColors[p] }]} />
              <ThemedText type="small" themeColor="textSecondary" style={styles.legendText}>
                {p}
              </ThemedText>
            </View>
          ))}
        </View>

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.flex}
        >
          <FlatList
            data={todos}
            keyExtractor={(item) => item.id}
            keyboardDismissMode="on-drag"
            contentContainerStyle={todos.length === 0 ? styles.empty : styles.list}
            ListEmptyComponent={
              loaded ? (
                <ThemedText type="small" themeColor="textSecondary" style={styles.emptyText}>
                  Nothing to do yet.
                </ThemedText>
              ) : null
            }
            renderItem={({ item }) => (
              <TodoRow
                item={item}
                onToggle={(id) =>
                  setTodos((prev) => prev.map((t) => (t.id === id ? { ...t, done: !t.done } : t)))
                }
                onDelete={(id) => setTodos((prev) => prev.filter((t) => t.id !== id))}
                onCyclePriority={(id) =>
                  setTodos((prev) =>
                    prev.map((t) => (t.id === id ? { ...t, priority: nextPriority[t.priority] } : t)),
                  )
                }
              />
            )}
          />

          <View style={[styles.inputBar, { borderTopColor: theme.textSecondary }]}>
            <ThemedView type="backgroundElement" style={styles.inputRow}>
              <TextInput
                value={input}
                onChangeText={setInput}
                onSubmitEditing={addTodo}
                placeholder="Add a todo…"
                placeholderTextColor={theme.textSecondary}
                returnKeyType="done"
                style={[styles.input, { color: theme.text }]}
                accessibilityLabel="New todo text"
              />
              <Pressable
                onPress={addTodo}
                style={[styles.addButton, { backgroundColor: theme.backgroundSelected }]}
                accessibilityLabel="Add todo"
              >
                <ThemedText style={styles.addButtonText}>+</ThemedText>
              </Pressable>
            </ThemedView>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: Spacing.three, gap: Spacing.two },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.one,
  },
  legendRow: {
    flexDirection: 'row',
    gap: Spacing.three,
    paddingHorizontal: Spacing.one,
  },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: Spacing.one },
  legendChip: { width: 12, height: 12, borderRadius: 4 },
  legendText: { textTransform: 'capitalize' },
  inputBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingTop: Spacing.two,
  },
  flex: { flex: 1 },
  list: { gap: Spacing.two, paddingBottom: Spacing.two },
  empty: { flex: 1, justifyContent: 'center' },
  emptyText: { textAlign: 'center' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    borderRadius: Spacing.two + 4,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.two + 4,
  },
  priorityChip: {
    width: 18,
    height: 18,
    borderRadius: 6,
  },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: Spacing.two },
  rowMainDone: { opacity: 0.55 },
  checkbox: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: '#3c87f7' },
  checkboxDone: { backgroundColor: '#3c87f7' },
  textDone: { textDecorationLine: 'line-through' },
  delete: { paddingHorizontal: Spacing.one },
  inputRow: {
    flexDirection: 'row',
    gap: Spacing.two,
    borderRadius: Spacing.two + 4,
    paddingHorizontal: Spacing.two + 4,
    paddingVertical: Spacing.one,
    alignItems: 'center',
  },
  input: { flex: 1, fontSize: 16, minHeight: 44 },
  addButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addButtonText: { fontSize: 22, lineHeight: 26 },
});
