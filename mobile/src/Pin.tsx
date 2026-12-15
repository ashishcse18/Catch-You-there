import { View } from 'react-native'
import { Member } from './model'
import { Avatar, T, Tap, center, shade, useC } from './ui'
export function Pin({ p, self, act }: { p: Member; self: boolean; act: () => void }) {
  const c = useC(),
    tint = p.tint || c.main
  return (
    <Tap label={'Locate ' + p.name} onPress={act} style={[center, { width: 94, height: 100 }]}>
      <View
        style={[
          shade,
          center,
          {
            width: 56,
            height: 56,
            borderRadius: 30,
            backgroundColor: '#fff',
            borderWidth: 3,
            borderColor: tint,
          },
        ]}
      >
        <View
          style={{
            backgroundColor: tint,
            width: 16,
            height: 16,
            transform: [{ rotate: '45deg' }],
            position: 'absolute',
            bottom: -5,
            borderRadius: 3,
          }}
        />
        <View style={[center, { backgroundColor: '#fff', width: 50, height: 50, borderRadius: 26 }]}>
          <Avatar p={p} size={44} />
        </View>
      </View>
      <View
        style={[
          shade,
          {
            backgroundColor: self ? tint : c.paper,
            paddingVertical: 4,
            paddingHorizontal: 11,
            borderRadius: 14,
            marginTop: 10,
            maxWidth: 94,
          },
        ]}
      >
        <T size={12} one color={self ? 'white' : c.ink} w={3}>
          {self ? 'You' : p.name.split(' ')[0]}
        </T>
      </View>
    </Tap>
  )
}
