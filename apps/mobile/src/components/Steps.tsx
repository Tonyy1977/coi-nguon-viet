import { Text, View } from 'react-native';
import { light } from '@/lib/theme';

export function StepHeader({ step }: { step: 1 | 2 | 3 }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
      <Text style={{ fontSize: 13, color: light.soft }}>Bước {step} / 3</Text>
      <View style={{ flexDirection: 'row', gap: 6 }} accessibilityElementsHidden>
        {[1, 2, 3].map((i) => (
          <View
            key={i}
            style={{ width: 22, height: 6, borderRadius: 3, backgroundColor: i <= step ? light.accent : '#E0D3B6' }}
          />
        ))}
      </View>
    </View>
  );
}
