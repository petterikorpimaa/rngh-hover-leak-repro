# RNGH hover UIPointerInteraction leak repro

Reproduction for [software-mansion/react-native-gesture-handler#4290](https://github.com/software-mansion/react-native-gesture-handler/issues/4290) (fix in [PR #4291](https://github.com/software-mansion/react-native-gesture-handler/pull/4291)).

## The bug

Every `Gesture.Hover()` adds a `UIPointerInteraction` to its view on iOS. When the handler is detached, `unbindFromView` in `RNHoverHandler.m` calls `[super unbindFromView]` first. That detaches the gesture recognizer and sets `recognizer.view` to nil, so the following `removeInteraction:` is a message to nil and does nothing. The `UIPointerInteraction` stays on the `UIView` for the rest of its life.

Two visible consequences, both confirmed on a real iPad running iPadOS 26:

1. Fabric recycles the freed view into an unrelated component. By then the interaction's delegate (the recognizer) is gone, and a `UIPointerInteraction` with a nil delegate applies the system default hover effect over the whole view. Views that never had any hover gesture start showing the native hover highlight (very prominent with the Liquid Glass style).
2. If a view carrying a leaked interaction has shown the hover effect and is then unmounted, the app crashes with SIGABRT from Fabric's assertion in `-[RCTViewComponentView unmountChildComponentView:index:]` (the system hover effect changes the view hierarchy around the poisoned view, and the next unmount transaction finds it in a state Fabric does not expect).

## Requirements

- An iPad with Apple Pencil hover or a trackpad pointer. iPadOS 26 makes the effect easiest to see.
- A development build. Expo Go does not work for this: it bundles RNGH 2.28.0, where the hover recognizer is created with `initWithTarget:gestureHandler` instead of `initWithTarget:self` (changed later), which keeps the interaction's delegate alive and masks the visible symptom. The interaction still leaks there too.

## Run

```
npm install
npx expo run:ios --device
```

## Steps

The app contains two independent tests. Nothing in the app configures a hover effect, so no native highlight should ever appear.

**Test 1: swap the gesture type.** Hover the yellow box (it turns orange via a JS callback), tap "Swap to tap gesture", hover the box again. Swapping the gesture type makes RNGH drop the hover handler and re-attach, so the broken unbind runs while the view stays mounted. Observed on device: after the swap the box shows the native hover effect even though it only has a tap gesture. Three taps, fully deterministic, no recycling involved.

**Test 2: recycled views.** Tap "Unmount hover views" (10 green boxes with bare hover gestures unmount and their native views enter the recycle pool), then tap "Add 30 targets" twice and hover the numbered gray targets. Observed on device: targets 1 to 10, which received the recycled hover views, show the native hover effect. Tapping "Clear" after hovering them crashes the app.

## Versions

- Expo SDK 57
- react-native 0.86.0
- react-native-gesture-handler 2.32.0 (the same code is on `main`)
