import { Link, router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Text, TextInput, View } from 'react-native';
import { Body, Btn, Card } from '@/components/ui';
import { TEMPLES } from '@/lib/mock';
import { searchTemples } from '@/lib/search';
import { useStore } from '@/lib/store';
import { light } from '@/lib/theme';
import { hoiHuyKetNoi } from './hoiHuyKetNoi';
import { KEO_CAT_BAN_PHIM } from '@/components/banPhim';

/** Danh sách chùa (trước là tab Chùa), nay nằm trong tab Tôn giáo khi chọn Phật giáo. */
export function ChuaList() {
  const { state, toggleFollow } = useStore();
  const mine = TEMPLES.filter((t) => state.follows.includes(t.id));
  const others = TEMPLES.filter((t) => !state.follows.includes(t.id));
  const [q, setQ] = useState('');
  const searching = q.trim().length > 0;
  const found = searchTemples(TEMPLES, q);

  const Row = ({ id }: { id: string }) => {
    const t = TEMPLES.find((x) => x.id === id)!;
    const on = state.follows.includes(id);
    return (
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Link href={{ pathname: '/chua/[id]', params: { id } }} asChild>
          <Pressable style={{ flex: 1 }} accessibilityRole="link">
            <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{t.name}</Text>
            <Text style={{ fontSize: 13, color: light.soft, marginTop: 2 }}>
              {t.city} · {String(t.miles).replace('.', ',')} dặm
            </Text>
            <Text style={{ fontSize: 12, color: light.ok, marginTop: 2, fontWeight: '500' }}>
              ✓ Đã xác minh · {t.followers} người kết nối
            </Text>
          </Pressable>
        </Link>
        <Pressable
          accessibilityRole="button"
          onPress={() => (on ? hoiHuyKetNoi(() => toggleFollow(id)) : toggleFollow(id))}
          style={{
            minHeight: 44,
            minWidth: 96,
            borderRadius: 12,
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: on ? light.accent : 'transparent',
            borderWidth: on ? 0 : 1,
            borderColor: light.accent,
          }}
        >
          <Text style={{ fontSize: 14, fontWeight: '600', color: on ? light.onAccent : light.accentText }}>
            {on ? 'Đã kết nối' : 'Kết nối'}
          </Text>
        </Pressable>
      </Card>
    );
  };

  return (
    <ScrollView
      contentContainerStyle={{ gap: 8, paddingTop: 12, paddingBottom: 16 }}
      keyboardShouldPersistTaps="handled"
      keyboardDismissMode={KEO_CAT_BAN_PHIM}
      automaticallyAdjustKeyboardInsets
    >
      <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft }}>ĐÃ KẾT NỐI</Text>
      {mine.length === 0 && <Body>Bạn chưa kết nối chùa nào.</Body>}
      {mine.map((t) => (
        <Row key={t.id} id={t.id} />
      ))}
      <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft, marginTop: 8 }}>
        GẦN BẠN
      </Text>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Tìm tên chùa hoặc thành phố"
          placeholderTextColor="#9C8E78"
          accessibilityLabel="Tìm chùa"
          returnKeyType="search"
          autoCorrect={false}
          style={{
            flex: 1,
            minHeight: 48,
            paddingHorizontal: 14,
            paddingRight: searching ? 48 : 14,
            borderWidth: 1,
            borderColor: light.fieldBorder,
            borderRadius: 12,
            backgroundColor: light.field,
            fontSize: 15,
            color: light.ink,
          }}
        />
        {searching && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa chữ đã gõ"
            onPress={() => setQ('')}
            style={{ position: 'absolute', right: 0, width: 48, height: 48, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: 18, color: light.soft }}>✕</Text>
          </Pressable>
        )}
      </View>
      {searching ? (
        <>
          <Text style={{ fontSize: 12, color: light.soft }}>
            {found.length > 0 ? `${found.length} chùa tìm thấy` : ''}
          </Text>
          {found.length === 0 && (
            <Body>
              Không tìm thấy chùa nào với “{q.trim()}”. Có thể chùa chưa đưa thông tin lên app.
            </Body>
          )}
          <Btn
            title={found.length === 0 ? 'Mời chùa này tham gia' : 'Không phải chùa bạn tìm? Mời chùa tham gia'}
            variant="outline"
            style={{ minHeight: 46 }}
            onPress={() => router.push({ pathname: '/chua/moi', params: { q: q.trim() } })}
          />
          {found.map((t) => (
            <Row key={t.id} id={t.id} />
          ))}
        </>
      ) : (
        others.map((t) => <Row key={t.id} id={t.id} />)
      )}
      {!searching && (
        <Btn
          title="Chưa thấy chùa của bạn? Mời chùa tham gia"
          variant="outline"
          style={{ minHeight: 46, marginTop: 4 }}
          onPress={() => router.push('/chua/moi')}
        />
      )}
      {state.chuaMoi.length > 0 && !searching && (
        <>
          <Text style={{ fontSize: 12, fontWeight: '600', letterSpacing: 0.5, color: light.soft, marginTop: 8 }}>ĐÃ MỜI, CHỜ CHÙA THAM GIA</Text>
          {state.chuaMoi.map((m) => (
            <Card key={m.id}>
              <Text style={{ fontSize: 16, fontWeight: '600', color: light.ink }}>{m.ten}</Text>
              {m.city ? <Body>{m.city}</Body> : null}
            </Card>
          ))}
        </>
      )}
      <View style={{ height: 4 }} />
      <Text style={{ fontSize: 11, color: light.soft }}>Tên chùa trên màn này là dữ liệu mẫu.</Text>
    </ScrollView>
  );
}
