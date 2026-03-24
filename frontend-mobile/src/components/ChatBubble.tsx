import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, Image, ActivityIndicator } from 'react-native';
import { CheckCheck } from 'lucide-react-native';
import dayjs from 'dayjs';

interface ChatBubbleProps {
  message: {
    id: string | number;
    content?: string;
    message?: string;
    created_at?: string;
    createdAt?: string;
    read_at?: string;
    readAt?: string;
    sender_id?: string;
    senderId?: string;
    status?: string;
    type?: string;
  };
  user: {
    id: string;
  };
  isFirstInGroup?: boolean;
  isLastInGroup?: boolean;
}

export const ChatBubble = ({ message, user, isFirstInGroup = true, isLastInGroup = true }: ChatBubbleProps) => {
  const scale = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    Animated.spring(scale, {
        toValue: 1,
        friction: 5,
        tension: 100,
        useNativeDriver: true,
    }).start();
  }, [message.id]);

  // Support both snake_case (Postgres DB) and camelCase (Optimistic UI) 
  const messageSenderId = String(message.sender_id || message.senderId);
  const isOwn = messageSenderId === String(user?.id);
  
  const content = message.content || message.message || '';
  const timestamp = message.created_at || message.createdAt || new Date().toISOString();
  // Support UI optimistic check or database timestamp value
  const isRead = Boolean(message.read_at || (message as any).readAt);

  return (
    <View
      style={{
        width: '100%',
        paddingHorizontal: 10,
        marginTop: isFirstInGroup ? 10 : 2,
        marginBottom: isLastInGroup ? 6 : 0,
        alignItems: isOwn ? 'flex-end' : 'flex-start',
      }}
    >
      <Animated.View
        style={{
          backgroundColor: isOwn ? '#22c55e' : '#ffffff',
          borderTopLeftRadius: isOwn ? 16 : (isFirstInGroup ? 16 : 6),
          borderTopRightRadius: isOwn ? (isFirstInGroup ? 16 : 6) : 16,
          borderBottomLeftRadius: isOwn ? 16 : (isLastInGroup ? 16 : 6),
          borderBottomRightRadius: isOwn ? (isLastInGroup ? 16 : 6) : 16,
          paddingVertical: message.type === 'image' ? 4 : 10,
          paddingHorizontal: message.type === 'image' ? 4 : 14,
          borderWidth: isOwn ? 0 : 1,
          borderColor: '#e5e7eb',
          maxWidth: '80%',
          alignSelf: isOwn ? 'flex-end' : 'flex-start',
          transform: [{ scale }],
          
          // 🔥 shadow
          shadowColor: '#000',
          shadowOpacity: 0.05,
          shadowRadius: 3,
          elevation: 1,
        }}
      >
        {isLastInGroup && (
          <View
            style={{
              position: 'absolute',
              bottom: 2,
              right: isOwn ? -2 : undefined,
              left: isOwn ? undefined : -2,
              width: 8,
              height: 8,
              backgroundColor: isOwn ? '#22c55e' : '#fff',
              transform: [{ rotate: '45deg' }],
              zIndex: -1,
              borderBottomLeftRadius: 2,
              borderBottomWidth: isOwn ? 0 : 1,
              borderLeftWidth: isOwn ? 0 : 1,
              borderColor: '#e5e7eb',
            }}
          />
        )}
        
        {message.status === 'uploading' && (
             <View style={{ width: 200, height: 150, justifyContent: 'center', alignItems: 'center' }}>
                <ActivityIndicator color={isOwn ? '#fff' : '#22c55e'} />
             </View>
        )}

        {message.type === 'image' && message.status !== 'uploading' && (
            <Image 
                source={{ uri: content }} 
                style={{ 
                    width: 200, 
                    height: 150, 
                    borderRadius: 12,
                    backgroundColor: '#f3f4f6'
                }}
                resizeMode="cover"
            />
        )}

        {message.type !== 'image' && (
            <Text style={{ color: isOwn ? '#fff' : '#1f2937', fontSize: 15 }}>
                {content}
            </Text>
        )}
        {isLastInGroup && (
          <View style={{ flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-end', marginTop: 4 }}>
            <Text
              style={{
                fontSize: 10,
                color: isOwn ? '#e5e5e5' : '#6b7280',
              }}
            >
              {dayjs(timestamp).format('HH:mm')}
            </Text>
            {isOwn && (message.status === 'sent' || message.status === 'delivered' || message.read_at || (message as any).readAt) && (
              <CheckCheck
                size={14}
                color={isRead ? "#22c55e" : "#d1d5db"}
                style={{ marginLeft: 4 }}
              />
            )}
          </View>
        )}
      </Animated.View>
    </View>
  );
};


