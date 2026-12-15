import React from 'react'
import {
  Image,
  Pressable,
  Switch,
  Text,
  TextInput,
  View,
  StyleSheet,
  ViewStyle,
  TextStyle,
  TextInputProps,
  StyleProp,
  useWindowDimensions,
  Platform,
  ActivityIndicator,
} from 'react-native'
import { Feather, MaterialCommunityIcons as M } from '@expo/vector-icons'
import { LinearGradient } from 'expo-linear-gradient'
import { Member, liveNow, when, hasFix } from './model'
import { useStore, detail } from './store'

export const day = {
  paper: '#FFFFFF',
  ink: '#19213B',
  muted: '#707992',
  line: '#EBEDF4',
  wash: '#F6F7FB',
  main: '#5D50EC',
  tint: '#F0EEFF',
  green: '#129971',
  danger: '#DF3D56',
  pink: '#FFF0F2',
  mint: '#E7FAF3',
}
export const night = {
  paper: '#182238',
  ink: '#F3F5FF',
  muted: '#ABB8D2',
  line: '#2D3951',
  wash: '#10192A',
  main: '#A79AFF',
  tint: '#332E57',
  green: '#46D6A4',
  danger: '#FF8497',
  pink: '#482939',
  mint: '#174139',
}
export const useC = () => useStore((s) => (s.dark ? night : day))
export function useWide() {
  const { width, height } = useWindowDimensions()
  return width >= 926 && height >= 500
}
export const row: ViewStyle = { flexDirection: 'row', alignItems: 'center' }
export const center: ViewStyle = { alignItems: 'center', justifyContent: 'center' }
export const shade: ViewStyle =
  Platform.OS === 'web'
    ? { boxShadow: '0 6px 28px rgba(25,39,81,0.12),0 1px 4px rgba(25,39,81,0.07)' }
    : { elevation: 6 }
export const gradient = ['#417FFF', '#7244F4'] as const
export const font = [
  'Inter_400Regular',
  'Inter_500Medium',
  'Inter_600SemiBold',
  'Inter_700Bold',
  'Inter_800ExtraBold',
]
export type Icon = React.ComponentProps<typeof Feather>['name']
export function I({ name, size = 20, color }: { name: Icon; size?: number; color?: string }) {
  const c = useC()
  return <Feather name={name} size={size} color={color || c.ink} />
}
export function T({
  children,
  size = 14,
  w = 1,
  color,
  style,
  one = false,
}: {
  children?: React.ReactNode
  size?: number
  w?: number
  color?: string
  style?: StyleProp<TextStyle>
  one?: boolean
}) {
  const c = useC()
  return (
    <Text
      numberOfLines={one ? 1 : undefined}
      style={[
        {
          fontFamily: font[w],
          color: color || c.ink,
          fontSize: size,
          letterSpacing: size >= 18 ? -0.6 : -0.18,
          lineHeight: Math.round(size * 1.4),
        },
        style,
      ]}
    >
      {children}
    </Text>
  )
}
export function Tap({
  label,
  onPress,
  children,
  style,
  disabled = false,
  hover,
}: {
  label: string
  onPress: () => void
  children: React.ReactNode
  style?: StyleProp<ViewStyle>
  disabled?: boolean
  hover?: string
}) {
  const [over, setOver] = React.useState(false)
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setOver(true)}
      onHoverOut={() => setOver(false)}
      style={({ pressed }) => [
        style,
        over && hover ? { backgroundColor: hover } : null,
        { opacity: disabled ? 0.43 : pressed ? 0.68 : 1 },
      ]}
    >
      {children}
    </Pressable>
  )
}
export function Brand() {
  const c = useC()
  return (
    <View style={[row, { gap: 8 }]}>
      <LinearGradient
        colors={gradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0.9 }}
        style={[center, { width: 38, height: 38, borderRadius: 13 }]}
      >
        <M name="map-marker-radius" color="white" size={27} />
      </LinearGradient>
      <T w={4} size={23} style={{ letterSpacing: -1.1 }}>
        Live<Text style={{ color: c.main }}>Track</Text>
      </T>
    </View>
  )
}
export function Button({
  title,
  icon,
  act,
  kind = 'main',
  disabled = false,
}: {
  title: string
  icon?: Icon
  act: () => void
  kind?: 'main' | 'soft' | 'red' | 'text'
  disabled?: boolean
}) {
  const c = useC(),
    busy = useStore((s) => s.busy),
    color = kind === 'text' || kind === 'soft' ? c.main : 'white'
  return (
    <Tap
      label={title}
      onPress={act}
      disabled={busy || disabled}
      style={[
        row,
        center,
        {
          minHeight: 50,
          paddingHorizontal: 16,
          paddingVertical: 10,
          gap: 9,
          borderRadius: 15,
          overflow: 'hidden',
          backgroundColor: kind === 'red' ? '#E44961' : kind === 'soft' ? c.tint : 'transparent',
        },
      ]}
    >
      {kind === 'main' && (
        <LinearGradient
          colors={gradient}
          start={{ x: 0, y: 0.5 }}
          end={{ x: 1, y: 0.5 }}
          style={StyleSheet.absoluteFill}
        />
      )}
      {busy && kind === 'main' ? (
        <ActivityIndicator color="white" />
      ) : icon ? (
        <I name={icon} color={color} size={18} />
      ) : null}
      <T color={color} w={3} size={15}>
        {title}
      </T>
    </Tap>
  )
}
export function Round({
  icon,
  label,
  act,
  tint = false,
  fill = false,
}: {
  icon: Icon
  label: string
  act: () => void
  tint?: boolean
  fill?: boolean
}) {
  const c = useC()
  return (
    <Tap
      label={label}
      onPress={act}
      hover={c.line}
      style={[
        center,
        {
          width: 42,
          height: 42,
          borderRadius: 22,
          backgroundColor: tint ? c.tint : c.wash,
          overflow: 'hidden',
        },
      ]}
    >
      {fill && <LinearGradient colors={gradient} style={StyleSheet.absoluteFill} />}
      <I name={icon} color={fill ? 'white' : tint ? c.main : c.ink} size={fill ? 23 : 19} />
    </Tap>
  )
}
export function Avatar({
  p,
  size = 46,
  status = false,
}: {
  p: Member
  size?: number
  status?: boolean
}) {
  const c = useC()
  return (
    <View
      style={[center, { width: size, height: size, borderRadius: size / 2, backgroundColor: c.tint }]}
    >
      {p.photo ? (
        <Image source={p.photo} style={{ width: size, height: size, borderRadius: size / 2 }} />
      ) : (
        <T w={3} size={size * 0.36} color={c.main}>
          {p.name.slice(0, 1).toUpperCase()}
        </T>
      )}
      {status && (
        <View
          style={{
            position: 'absolute',
            bottom: 0,
            right: 0,
            width: 14,
            height: 14,
            borderRadius: 8,
            borderWidth: 2.4,
            borderColor: c.paper,
            backgroundColor: liveNow(p) ? '#1BC488' : '#ADB3C2',
          }}
        />
      )}
    </View>
  )
}
export function Power({ value }: { value?: number }) {
  const c = useC()
  if (value == null) return null
  return (
    <View style={[row, { gap: 5 }]}>
      <View style={[row, { gap: 1 }]}>
        <View
          style={{
            width: 18,
            height: 10,
            borderColor: c.muted,
            borderWidth: 1,
            borderRadius: 3,
            padding: 1,
          }}
        >
          <View
            style={{
              backgroundColor: value > 40 ? '#1BBB83' : value > 15 ? '#F5A940' : c.danger,
              width: (value + '%') as any,
              height: '100%',
              borderRadius: 1,
            }}
          />
        </View>
        <View style={{ width: 1.5, height: 4, backgroundColor: c.muted, borderRadius: 2 }} />
      </View>
      <T size={12} w={2} color={c.muted}>
        {value}%
      </T>
    </View>
  )
}
export function Person({ p, self = false, act }: { p: Member; self?: boolean; act?: () => void }) {
  const c = useC()
  return (
    <Tap
      label={'View ' + p.name}
      onPress={act || (() => detail(p))}
      hover={c.wash}
      style={[row, { gap: 13, borderRadius: 15, paddingHorizontal: 12, paddingVertical: 15 }]}
    >
      <Avatar p={p} size={48} status />
      <View style={{ flex: 1, gap: 4 }}>
        <View style={[row, { gap: 6 }]}>
          <T one w={3} size={15} style={{ flexShrink: 1 }}>
            {p.name}
          </T>
          {self && (
            <View
              style={{
                backgroundColor: c.tint,
                borderRadius: 6,
                paddingHorizontal: 6,
                paddingVertical: 1,
              }}
            >
              <T color={c.main} w={3} size={10}>
                You
              </T>
            </View>
          )}
        </View>
        <T one size={12} color={c.muted}>
          {p.place || (hasFix(p) ? (liveNow(p) ? 'Live location' : 'Last known') : 'Waiting for GPS')}
        </T>
      </View>
      <View style={{ alignItems: 'flex-end', gap: 5 }}>
        <Power value={p.battery} />
        <T color={c.muted} size={11}>
          {when(p.recordedAt)}
        </T>
      </View>
    </Tap>
  )
}
export function Entry({
  icon,
  title,
  hint,
  act,
  right,
  red = false,
}: {
  icon: Icon
  title: string
  hint?: string
  act?: () => void
  right?: React.ReactNode
  red?: boolean
}) {
  const c = useC()
  const body = (
    <>
      <View
        style={[
          center,
          { backgroundColor: red ? c.pink : c.tint, width: 40, height: 40, borderRadius: 13 },
        ]}
      >
        <I name={icon} color={red ? c.danger : c.main} size={19} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T color={red ? c.danger : c.ink} size={14} w={2}>
          {title}
        </T>
        {!!hint && (
          <T color={c.muted} size={12}>
            {hint}
          </T>
        )}
      </View>
      {right || (act ? <I name="chevron-right" color={c.muted} size={17} /> : null)}
    </>
  )
  const style = [row, { gap: 13, paddingVertical: 11, paddingHorizontal: 5, borderRadius: 13 }]
  return act ? (
    <Tap label={title} onPress={act} style={style} hover={c.wash}>
      {body}
    </Tap>
  ) : (
    <View style={style}>{body}</View>
  )
}
export function Toggle({
  value,
  act,
  label,
}: {
  value: boolean
  act: (v: boolean) => void
  label: string
}) {
  const c = useC()
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={label}
      accessibilityState={{ checked: value }}
      onPress={() => act(!value)}
      style={[center, { minWidth: 46, minHeight: 44 }]}
    >
      <View
        style={{
          backgroundColor: value ? '#6555EC' : c.muted,
          borderRadius: 16,
          padding: 3,
          width: 46,
          height: 27,
          alignItems: value ? 'flex-end' : 'flex-start',
        }}
      >
        <View style={{ height: 21, width: 21, borderRadius: 13, backgroundColor: 'white' }} />
      </View>
    </Pressable>
  )
}
export function Line() {
  return <View style={{ height: 1, backgroundColor: useC().line }} />
}
export function Note({ children }: { children: React.ReactNode }) {
  return (
    <T color={useC().muted} size={14} w={0} style={{ lineHeight: 21 }}>
      {children}
    </T>
  )
}
export function Label({ children }: { children: React.ReactNode }) {
  return (
    <T
      color={useC().muted}
      size={11}
      w={3}
      style={{ letterSpacing: 1.2, textTransform: 'uppercase', marginTop: 14, marginBottom: 4 }}
    >
      {children}
    </T>
  )
}
export function Input(props: TextInputProps) {
  const c = useC()
  return (
    <TextInput
      autoCapitalize="none"
      autoCorrect={false}
      placeholderTextColor={c.muted}
      {...props}
      style={{
        backgroundColor: c.wash,
        borderColor: c.line,
        borderWidth: 1,
        padding: 15,
        borderRadius: 14,
        color: c.ink,
        fontFamily: font[1],
        fontSize: 15,
        minHeight: 52,
      }}
    />
  )
}
export function Options({
  labels,
  selected,
  act,
}: {
  labels: string[]
  selected: number
  act: (i: number) => void
}) {
  const c = useC()
  return (
    <View style={[row, { padding: 4, borderRadius: 15, backgroundColor: c.wash }]}>
      {labels.map((l, i) => (
        <Tap
          label={l}
          key={l}
          onPress={() => act(i)}
          style={[
            center,
            {
              flex: 1,
              paddingVertical: 10,
              borderRadius: 12,
              backgroundColor: i === selected ? c.paper : undefined,
            },
          ]}
        >
          <T w={2} size={13} color={i === selected ? c.main : c.muted}>
            {l}
          </T>
        </Tap>
      ))}
    </View>
  )
}
