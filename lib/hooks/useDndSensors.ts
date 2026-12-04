'use client';

import {
  defaultDropAnimationSideEffects,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  useSensor,
  useSensors,
  type DropAnimation,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';

export const SMOOTH_DROP_ANIMATION: DropAnimation = {
  duration: 210,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: '0.4' } },
  }),
};

/**
 * Shared @dnd-kit sensors combining desktop mouse distance activation,
 * touch delay+tolerance activation for iOS/iPadOS scroll compatibility,
 * and optional keyboard accessibility.
 */
export function useDndSensors(distance = 8, includeKeyboard = true) {
  const mouse = useSensor(MouseSensor, { activationConstraint: { distance } });
  const touch = useSensor(TouchSensor, {
    activationConstraint: { delay: 160, tolerance: 8 },
  });
  const keyboard = useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates });
  const sensors = useSensors(mouse, touch, keyboard);
  const pointerOnly = useSensors(mouse, touch);
  return includeKeyboard ? sensors : pointerOnly;
}
