import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import {
  Gesture,
  GestureDetector,
  GestureHandlerRootView,
} from 'react-native-gesture-handler';

// Test 1: the same mounted view first has a Hover gesture, then a Tap gesture.
// Swapping the gesture type makes RNGH drop the hover handler and re-attach,
// so unbindFromView runs while the view stays visible. With the bug, the
// leaked UIPointerInteraction stays on this box and it starts showing the
// native hover effect even though it no longer has any hover gesture.
function SwapBox() {
  const [mode, setMode] = useState<'hover' | 'tap'>('hover');
  const [hovered, setHovered] = useState(false);

  const hover = Gesture.Hover()
    .runOnJS(true)
    .onBegin(() => setHovered(true))
    .onFinalize(() => setHovered(false));
  const tap = Gesture.Tap();
  const gesture = mode === 'hover' ? hover : tap;

  const swap = () => {
    setHovered(false);
    setMode((current) => (current === 'hover' ? 'tap' : 'hover'));
  };

  return (
    <View>
      <Text style={styles.heading}>Test 1: swap the gesture type</Text>
      <Text style={styles.step}>
        Hover the box (it reacts), tap "Swap to tap gesture", then hover it
        again. A native hover effect appearing after the swap is the bug.
      </Text>
      <GestureDetector gesture={gesture}>
        <View style={[styles.hoverBox, hovered && styles.hoverBoxHovered]}>
          <Text style={styles.hoverBoxText}>
            {mode === 'hover'
              ? hovered
                ? 'Hovering!'
                : 'Gesture.Hover() bound here'
              : 'Now only Gesture.Tap() is bound'}
          </Text>
        </View>
      </GestureDetector>
      <Pressable style={styles.button} onPress={swap}>
        <Text style={styles.buttonText}>
          {mode === 'hover' ? 'Swap to tap gesture' : 'Swap back to hover gesture'}
        </Text>
      </Pressable>
    </View>
  );
}

function SeedHoverBox({ index }: { index: number }) {
  const hover = Gesture.Hover();
  return (
    <GestureDetector gesture={hover}>
      <View style={styles.seed}>
        <Text style={styles.targetText}>H{index + 1}</Text>
      </View>
    </GestureDetector>
  );
}

// Test 2: unmounted hover views go to Fabric's recycle pool with the leaked
// interaction still attached. Adding new plain views (never removing) drains
// the pool, so the poisoned views resurface as inert gray targets that then
// show the native hover effect.
function RecycleTest() {
  const [seedsMounted, setSeedsMounted] = useState(true);
  const [targetCount, setTargetCount] = useState(0);

  return (
    <View>
      <Text style={styles.heading}>Test 2: recycled views</Text>
      <Text style={styles.step}>
        Tap "Unmount hover views", then "Add 30 targets" a couple of times.
        Hover over the gray targets. Any of them showing a native hover effect
        is the bug.
      </Text>
      <View style={styles.controls}>
        <Pressable
          style={styles.button}
          onPress={() => setSeedsMounted((mounted) => !mounted)}
        >
          <Text style={styles.buttonText}>
            {seedsMounted ? 'Unmount hover views' : 'Mount hover views'}
          </Text>
        </Pressable>
        <Pressable
          style={styles.button}
          onPress={() => setTargetCount((count) => count + 30)}
        >
          <Text style={styles.buttonText}>Add 30 targets</Text>
        </Pressable>
        <Pressable style={styles.button} onPress={() => setTargetCount(0)}>
          <Text style={styles.buttonText}>Clear</Text>
        </Pressable>
      </View>
      <View style={styles.grid}>
        {seedsMounted
          ? Array.from({ length: 10 }, (_, i) => (
              <SeedHoverBox key={i} index={i} />
            ))
          : null}
      </View>
      <View style={styles.grid}>
        {Array.from({ length: targetCount }, (_, i) => (
          <View key={i} style={styles.target}>
            <Text style={styles.targetText}>{i + 1}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>RNGH hover UIPointerInteraction leak</Text>
        <Text style={styles.step}>
          Needs an iPad with a trackpad pointer or Apple Pencil hover. Nothing
          in this app configures a hover effect, so no native highlight should
          ever appear.
        </Text>
        <SwapBox />
        <RecycleTest />
      </ScrollView>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#f4f4f4',
  },
  content: {
    paddingTop: 80,
    paddingHorizontal: 24,
    paddingBottom: 48,
    gap: 8,
  },
  title: {
    fontSize: 20,
    fontWeight: '600',
    marginBottom: 8,
  },
  heading: {
    fontSize: 16,
    fontWeight: '600',
    marginTop: 24,
    marginBottom: 4,
  },
  step: {
    fontSize: 14,
    color: '#333',
    marginBottom: 8,
  },
  controls: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  button: {
    backgroundColor: '#2563eb',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
    alignSelf: 'flex-start',
    marginTop: 8,
  },
  buttonText: {
    color: '#fff',
    fontWeight: '600',
  },
  hoverBox: {
    height: 80,
    borderRadius: 8,
    backgroundColor: '#fde68a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  hoverBoxHovered: {
    backgroundColor: '#f59e0b',
  },
  hoverBoxText: {
    fontWeight: '600',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  seed: {
    width: 72,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#a7f3d0',
    alignItems: 'center',
    justifyContent: 'center',
  },
  target: {
    width: 72,
    height: 48,
    borderRadius: 8,
    backgroundColor: '#d1d5db',
    alignItems: 'center',
    justifyContent: 'center',
  },
  targetText: {
    fontSize: 14,
    color: '#374151',
  },
});
