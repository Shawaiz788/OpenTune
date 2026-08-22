import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Image } from 'react-native';
import Colors from '../../constants/Colors';

interface MediaCardProps {
  title: string;
  subtitle?: string;
  imageUrl?: string;
  isCircular?: boolean;
  size?: number;
  onPress: () => void;
}

export const MediaCard: React.FC<MediaCardProps> = ({
  title,
  subtitle,
  imageUrl,
  isCircular = false,
  size = 148,
  onPress,
}) => {
  return (
    <TouchableOpacity
      style={[styles.container, { width: size }]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View
        style={[
          styles.imageWrapper,
          { width: size, height: size },
          isCircular && styles.circular,
        ]}
      >
        {imageUrl ? (
          <Image
            source={{ uri: imageUrl }}
            style={[styles.image, isCircular && styles.circular]}
          />
        ) : (
          <View
            style={[
              styles.image,
              styles.placeholder,
              isCircular && styles.circular,
            ]}
          />
        )}
      </View>

      <Text
        style={[styles.title, isCircular && styles.centerText]}
        numberOfLines={1}
      >
        {title}
      </Text>

      {subtitle ? (
        <Text
          style={[styles.subtitle, isCircular && styles.centerText]}
          numberOfLines={2}
        >
          {subtitle}
        </Text>
      ) : null}
    </TouchableOpacity>
  );
};

const styles = StyleSheet.create({
  container: {
    marginRight: 16,
  },
  imageWrapper: {
    backgroundColor: Colors.cardHover,
    borderRadius: 8,
    overflow: 'hidden',
    marginBottom: 8,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
  },
  image: {
    width: '100%',
    height: '100%',
  },
  circular: {
    borderRadius: 999,
  },
  placeholder: {
    backgroundColor: Colors.cardHover,
  },
  title: {
    color: Colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 2,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: 12,
    lineHeight: 16,
  },
  centerText: {
    textAlign: 'center',
  },
});
