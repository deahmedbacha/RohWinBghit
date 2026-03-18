/**
 * LocationSearchInput.tsx
 * Drop-in address search with animated suggestion dropdown.
 * Wraps useGeocoder — Algeria-scoped Mapbox Search Box API.
 *
 * Usage:
 *   <LocationSearchInput
 *     label="Lieu de départ"
 *     dotColor={C.green}
 *     value={pickupAddr}
 *     onSelect={(r) => { setPickupAddr(r.fullAddress); setPickupCoords({lat:r.lat,lng:r.lng}) }}
 *     autoReverseGPS
 *     userLocation={userLocation}
 *   />
 */

import React, { useState, useRef, useEffect, useCallback } from 'react'
import {
    View, Text, TextInput, StyleSheet, TouchableOpacity,
    FlatList, ActivityIndicator, Keyboard, Animated,
} from 'react-native'
import { useGeocoder, GeoSuggestion, GeoResult } from '../../hooks/useGeocoder'

// ── Palette ────────────────────────────────────────────────────────────────

const C = {
    bg: '#0F1923',
    card: '#1A2733',
    border: '#243447',
    text: '#FFFFFF',
    sub: '#8899AA',
    dim: '#4A6070',
    blue: '#2E86AB',
    red: '#E74C3C',
}

// ── SuggestionRow ──────────────────────────────────────────────────────────

function SuggestionRow({
    item, onPress, isLoading,
}: {
    item: GeoSuggestion
    onPress: (s: GeoSuggestion) => void
    isLoading: boolean
}) {
    return (
        <TouchableOpacity
            style={sr.row}
            onPress={() => onPress(item)}
            disabled={isLoading}
            activeOpacity={0.7}
        >
            <View style={sr.iconWrap}>
                <Text style={sr.icon}>📍</Text>
            </View>
            <View style={sr.textWrap}>
                <Text style={sr.name} numberOfLines={1}>{item.name}</Text>
                {item.fullAddress !== item.name && (
                    <Text style={sr.addr} numberOfLines={1}>{item.fullAddress}</Text>
                )}
            </View>
            {isLoading && (
                <ActivityIndicator size="small" color={C.blue} style={sr.spinner} />
            )}
        </TouchableOpacity>
    )
}

const sr = StyleSheet.create({
    row: { flexDirection: 'row', alignItems: 'center', padding: 12, borderBottomWidth: 1, borderColor: C.border },
    iconWrap: { marginRight: 10 },
    icon: { fontSize: 16 },
    textWrap: { flex: 1 },
    name: { color: C.text, fontSize: 14, fontWeight: '600' },
    addr: { color: C.sub, fontSize: 12, marginTop: 2 },
    spinner: { marginLeft: 8 },
})

// ── Props ──────────────────────────────────────────────────────────────────

interface LocationSearchInputProps {
    label: string
    dotColor: string
    value: string
    onSelect: (result: GeoResult) => void
    placeholder?: string
    autoReverseGPS?: boolean               // auto-fill from GPS on mount (pickup only)
    userLocation?: [number, number] | null  // [lng, lat]
    testID?: string
}

// ── Component ──────────────────────────────────────────────────────────────

export default function LocationSearchInput({
    label, dotColor, value, onSelect,
    placeholder, autoReverseGPS = false,
    userLocation, testID,
}: LocationSearchInputProps) {
    const {
        suggestions, loading, reverseLoading, error,
        suggest, retrieve, reverse, clearSuggestions,
    } = useGeocoder()

    const [text, setText] = useState(value)
    const [focused, setFocused] = useState(false)
    const [retrievingId, setRetrievingId] = useState<string | null>(null)

    const inputRef = useRef<TextInput>(null)
    const dropdownAnim = useRef(new Animated.Value(0)).current

    const showDropdown = suggestions.length > 0 && focused

    // Animate dropdown in/out
    useEffect(() => {
        Animated.timing(dropdownAnim, {
            toValue: showDropdown ? 1 : 0,
            duration: 160,
            useNativeDriver: true,
        }).start()
    }, [showDropdown])

    // Sync external value → local text (e.g. reset after ride completion)
    useEffect(() => {
        if (value !== text) setText(value)
    }, [value])

    // Auto reverse-geocode pickup from GPS — only fires once on mount
    useEffect(() => {
        if (!autoReverseGPS || !userLocation || text.length > 0) return
        const [lng, lat] = userLocation
        reverse(lat, lng).then(result => {
            if (!result) return
            setText(result.fullAddress)
            onSelect(result)
        })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [userLocation])

    const handleChange = useCallback((val: string) => {
        setText(val)
        suggest(val)
    }, [suggest])

    const handleSelect = useCallback(async (s: GeoSuggestion) => {
        Keyboard.dismiss()
        setRetrievingId(s.mapboxId)
        const result = await retrieve(s)
        setRetrievingId(null)
        if (result) {
            setText(result.fullAddress)
            onSelect(result)
            clearSuggestions()
            setFocused(false)
        }
    }, [retrieve, onSelect, clearSuggestions])

    const handleClear = useCallback(() => {
        setText('')
        clearSuggestions()
        inputRef.current?.focus()
    }, [clearSuggestions])

    const handleBlur = useCallback(() => {
        // Delay so suggestion tap registers before list disappears
        setTimeout(() => {
            setFocused(false)
            clearSuggestions()
        }, 180)
    }, [clearSuggestions])

    return (
        <View style={s.wrapper} testID={testID}>

            {/* Input row */}
            <View style={[s.inputRow, focused && s.inputRowFocused]}>
                <View style={[s.dot, { backgroundColor: dotColor }]} />

                <TextInput
                    ref={inputRef}
                    style={s.input}
                    value={text}
                    onChangeText={handleChange}
                    onFocus={() => setFocused(true)}
                    onBlur={handleBlur}
                    placeholder={placeholder ?? label}
                    placeholderTextColor={C.dim}
                    returnKeyType="search"
                    autoCorrect={false}
                    autoCapitalize="none"
                    testID={`${testID ?? label}-input`}
                />

                {/* Right accessory */}
                {reverseLoading ? (
                    <ActivityIndicator size="small" color={C.blue} style={s.rightIcon} />
                ) : loading ? (
                    <ActivityIndicator size="small" color={C.sub} style={s.rightIcon} />
                ) : text.length > 0 ? (
                    <TouchableOpacity
                        onPress={handleClear}
                        style={s.rightIcon}
                        hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    >
                        <Text style={s.clearBtn}>✕</Text>
                    </TouchableOpacity>
                ) : null}
            </View>

            {/* Error */}
            {!!error && !focused && (
                <Text style={s.error}>{error}</Text>
            )}

            {/* Suggestion dropdown */}
            {showDropdown && (
                <Animated.View
                    style={[s.dropdown, {
                        opacity: dropdownAnim,
                        transform: [{
                            translateY: dropdownAnim.interpolate({
                                inputRange: [0, 1],
                                outputRange: [-8, 0],
                            })
                        }],
                    }]}
                >
                    <FlatList
                        data={suggestions}
                        keyExtractor={item => item.mapboxId}
                        keyboardShouldPersistTaps="always"
                        scrollEnabled={suggestions.length > 3}
                        style={s.list}
                        renderItem={({ item }) => (
                            <SuggestionRow
                                item={item}
                                onPress={handleSelect}
                                isLoading={retrievingId === item.mapboxId}
                            />
                        )}
                        ListFooterComponent={
                            <View style={s.attribution}>
                                <Text style={s.attributionText}>🗺 Mapbox Search</Text>
                            </View>
                        }
                    />
                </Animated.View>
            )}
        </View>
    )
}

const s = StyleSheet.create({
    wrapper: {
        position: 'relative',
        zIndex: 10,
        marginBottom: 10,
    },
    inputRow: {
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: C.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.border,
        paddingHorizontal: 12,
        height: 48,
    },
    inputRowFocused: {
        borderColor: C.blue,
    },
    dot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        marginRight: 10,
        flexShrink: 0,
    },
    input: {
        flex: 1,
        color: C.text,
        fontSize: 14,
        paddingVertical: 0,   // Android baseline fix
    },
    rightIcon: {
        marginLeft: 8,
        minWidth: 20,
        alignItems: 'center',
    },
    clearBtn: {
        color: C.sub,
        fontSize: 14,
        fontWeight: '600',
    },
    error: {
        color: C.red,
        fontSize: 12,
        marginTop: 4,
        marginLeft: 22,
    },
    dropdown: {
        position: 'absolute',
        top: 52,
        left: 0,
        right: 0,
        backgroundColor: C.card,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: C.border,
        overflow: 'hidden',
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.3,
        shadowRadius: 8,
        elevation: 12,
        zIndex: 100,
    },
    list: {
        maxHeight: 220,
    },
    attribution: {
        padding: 8,
        alignItems: 'center',
        borderTopWidth: 1,
        borderColor: C.border,
    },
    attributionText: {
        color: C.dim,
        fontSize: 11,
    },
})
