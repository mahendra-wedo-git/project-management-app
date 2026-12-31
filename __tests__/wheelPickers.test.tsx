import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Provider } from 'react-redux';
import { configureStore } from '@reduxjs/toolkit';
import { TouchableOpacity } from 'react-native';
import {
  WheelDatePicker,
  clampDateParts,
  formatIsoDateParts,
  getDaysInMonth,
  parseIsoDateParts,
} from '../src/components/WheelDatePicker';
import { WheelDurationPicker } from '../src/components/WheelDurationPicker';
import { WheelPickerColumn } from '../src/components/WheelPickerColumn';

const LIGHT_THEME = {
  isDark: false,
  primaryColour: '#3F76FF',
  primaryDisabledColor: '#A5B4FC',
  primaryTextColor: '#171717',
  secondaryTextColor: '#525252',
  tertiaryTextColor: '#737373',
  placeholderTextColor: '#A3A3A3',
  primaryBackgroundDefaultColor: '#FFFFFF',
  secondaryBackgroundDefaultColor: '#F5F5F5',
  borderSubtle01Color: '#E5E5E5',
};

function makeStore() {
  return configureStore({
    reducer: {
      theme: () => ({ theme: LIGHT_THEME, colors: LIGHT_THEME }),
    },
  });
}

function getAllText(tree: ReactTestRenderer.ReactTestRenderer): string {
  const out: string[] = [];
  const walk = (n: any) => {
    if (!n) return;
    if (typeof n === 'string' || typeof n === 'number') {
      out.push(String(n));
      return;
    }
    if (Array.isArray(n.children)) {
      n.children.forEach(walk);
    }
  };
  walk(tree.toJSON());
  return out.join(' ');
}

function findButtonByText(
  tree: ReactTestRenderer.ReactTestRenderer,
  label: string,
) {
  const walkInstance = (inst: any): string => {
    if (!inst) return '';
    if (typeof inst === 'string' || typeof inst === 'number') {
      return String(inst);
    }
    if (Array.isArray(inst.children)) {
      return inst.children.map(walkInstance).join('');
    }
    return '';
  };
  return tree.root
    .findAllByType(TouchableOpacity)
    .find(btn => walkInstance(btn).trim() === label);
}

describe('WheelDatePicker & WheelDurationPicker', () => {
  it('handles leap years and month lengths accurately', () => {
    expect(getDaysInMonth(2024, 1)).toBe(29);
    expect(getDaysInMonth(2026, 1)).toBe(28);
    expect(getDaysInMonth(2026, 3)).toBe(30);
    expect(getDaysInMonth(2026, 11)).toBe(31);
  });

  it('clamps future dates and Feb overflow cleanly', () => {
    const min = parseIsoDateParts('2020-01-01');
    const max = parseIsoDateParts('2026-12-31');

    expect(
      formatIsoDateParts(
        clampDateParts({ year: 2027, month: 5, day: 10 }, min, max),
      ),
    ).toBe('2026-06-10');

    expect(
      formatIsoDateParts(
        clampDateParts({ year: 2026, month: 11, day: 31 }, min, max),
      ),
    ).toBe('2026-12-31');

    expect(
      formatIsoDateParts(
        clampDateParts({ year: 2026, month: 1, day: 31 }, min, max),
      ),
    ).toBe('2026-02-28');
  });

  it('renders WheelDatePicker preview and confirms selected date', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={makeStore()}>
          <WheelDatePicker
            value="2026-12-20"
            maxDate="2026-12-31"
            onCancel={onCancel}
            onConfirm={onConfirm}
          />
        </Provider>,
      );
    });

    expect(getAllText(tree)).toContain('Dec 20, 2026');
    const columnLabels = tree.root
      .findAllByType(WheelPickerColumn)
      .map(n => n.props.accessibilityLabel);
    expect(columnLabels).toEqual(['Year', 'Month', 'Day']);
    const confirmBtn = findButtonByText(tree, 'Confirm');
    expect(confirmBtn).toBeDefined();
    await act(async () => confirmBtn!.props.onPress());
    expect(onConfirm).toHaveBeenCalledWith('2026-12-20');
  });

  it('renders WheelDurationPicker presets and confirms selected hours/minutes', async () => {
    const onConfirm = jest.fn();
    const onCancel = jest.fn();
    let tree!: ReactTestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = ReactTestRenderer.create(
        <Provider store={makeStore()}>
          <WheelDurationPicker
            hours={0}
            minutes={0}
            onCancel={onCancel}
            onConfirm={onConfirm}
          />
        </Provider>,
      );
    });

    const preset2h = findButtonByText(tree, '2h');
    expect(preset2h).toBeDefined();
    await act(async () => preset2h!.props.onPress());

    const confirmBtn = findButtonByText(tree, 'Confirm');
    expect(confirmBtn).toBeDefined();
    await act(async () => confirmBtn!.props.onPress());
    expect(onConfirm).toHaveBeenCalledWith(2, 0);
  });
});
