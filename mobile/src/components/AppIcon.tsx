import React from 'react';
import { StyleProp, StyleSheet, Text, TextStyle, View, ViewStyle } from 'react-native';

type AppIconProps = {
  name: string;
  size?: number;
  color?: string;
  style?: StyleProp<ViewStyle | TextStyle>;
};

const iconText = (
  glyph: string,
  size: number,
  color: string,
  style?: StyleProp<ViewStyle | TextStyle>,
  weight: TextStyle['fontWeight'] = '700'
) => (
  <Text
    style={[
      styles.textIcon,
      {
        color,
        fontSize: size * 0.9,
        lineHeight: size,
        fontWeight: weight,
      },
      style as StyleProp<TextStyle>,
    ]}
  >
    {glyph}
  </Text>
);

const IconFrame = ({
  size,
  style,
  children,
}: {
  size: number;
  style?: StyleProp<ViewStyle | TextStyle>;
  children: React.ReactNode;
}) => (
  <View style={[styles.frame, { width: size, height: size }, style as StyleProp<ViewStyle>]}>
    {children}
  </View>
);

export default function AppIcon({
  name,
  size = 18,
  color = '#111111',
  style,
}: AppIconProps) {
  const stroke = Math.max(1.8, size * 0.1);
  const dot = Math.max(3, size * 0.16);
  const smallDot = Math.max(2, size * 0.14);
  const commonBorder = {
    borderColor: color,
    borderWidth: stroke,
    backgroundColor: 'transparent' as const,
  };

  if (name === 'heart') return iconText('\u2665', size, color, style, '600');
  if (name === 'heart-outline') return iconText('\u2661', size, color, style, '600');
  if (name === 'sparkles') return iconText('\u2726', size, color, style, '700');
  if (name === 'sparkles-outline') return iconText('\u2727', size, color, style, '700');

  if (name === 'options' || name === 'options-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.dot,
            { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color, top: size * 0.18 },
          ]}
        />
        <View
          style={[
            styles.dot,
            { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color, top: size * 0.42 },
          ]}
        />
        <View
          style={[
            styles.dot,
            { width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color, top: size * 0.66 },
          ]}
        />
      </IconFrame>
    );
  }

  if (name === 'search-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.58,
              height: size * 0.58,
              borderRadius: size,
              left: size * 0.08,
              top: size * 0.08,
            },
          ]}
        />
        <View
          style={[
            styles.line,
            {
              width: size * 0.34,
              height: stroke,
              backgroundColor: color,
              right: size * 0.06,
              bottom: size * 0.08,
              transform: [{ rotate: '45deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (name === 'close-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.lineCenter,
            {
              width: size * 0.72,
              height: stroke,
              backgroundColor: color,
              marginLeft: -(size * 0.36),
              marginTop: -(stroke / 2),
              transform: [{ rotate: '45deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.lineCenter,
            {
              width: size * 0.72,
              height: stroke,
              backgroundColor: color,
              marginLeft: -(size * 0.36),
              marginTop: -(stroke / 2),
              transform: [{ rotate: '-45deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (name === 'chevron-back' || name === 'chevron-forward') {
    const isForward = name === 'chevron-forward';
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.chevronLine,
            {
              width: size * 0.48,
              height: stroke,
              backgroundColor: color,
              left: isForward ? size * 0.36 : size * 0.18,
              top: size * 0.3,
              transform: [{ rotate: isForward ? '45deg' : '-45deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.chevronLine,
            {
              width: size * 0.48,
              height: stroke,
              backgroundColor: color,
              left: isForward ? size * 0.36 : size * 0.18,
              top: size * 0.58,
              transform: [{ rotate: isForward ? '-45deg' : '45deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (
    name === 'information-circle-outline' ||
    name === 'help-circle-outline' ||
    name === 'help-buoy-outline'
  ) {
    const label = name === 'information-circle-outline' ? 'i' : '?';
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.84,
              height: size * 0.84,
              borderRadius: size,
              left: size * 0.08,
              top: size * 0.08,
            },
          ]}
        />
        <Text
          style={[
            styles.innerLabel,
            {
              color,
              fontSize: size * 0.58,
              lineHeight: size,
              fontWeight: '700',
            },
          ]}
        >
          {label}
        </Text>
      </IconFrame>
    );
  }

  if (name === 'eye-outline' || name === 'eye-off-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.82,
              height: size * 0.54,
              borderRadius: size,
              left: size * 0.09,
              top: size * 0.23,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.16,
              height: size * 0.16,
              borderRadius: size,
              backgroundColor: color,
              left: size * 0.42,
              top: size * 0.42,
            },
          ]}
        />
        {name === 'eye-off-outline' ? (
          <View
            style={[
              styles.lineCenter,
              {
                width: size * 0.95,
                height: stroke,
                backgroundColor: color,
                marginLeft: -(size * 0.475),
                marginTop: -(stroke / 2),
                transform: [{ rotate: '-35deg' }],
              },
            ]}
          />
        ) : null}
      </IconFrame>
    );
  }

  if (name === 'chatbubble-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.84,
              height: size * 0.6,
              borderRadius: size * 0.2,
              left: size * 0.08,
              top: size * 0.12,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.26,
              height: size * 0.26,
              left: size * 0.26,
              bottom: size * 0.08,
              borderLeftWidth: stroke,
              borderBottomWidth: stroke,
              borderColor: color,
              transform: [{ skewX: '-24deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (name === 'mail-outline' || name === 'notifications' || name === 'notifications-outline') {
    const isBell = name !== 'mail-outline';

    if (isBell) {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.absolute,
              commonBorder,
              {
                width: size * 0.66,
                height: size * 0.52,
                left: size * 0.17,
                top: size * 0.18,
                borderTopLeftRadius: size * 0.3,
                borderTopRightRadius: size * 0.3,
                borderBottomLeftRadius: size * 0.16,
                borderBottomRightRadius: size * 0.16,
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: size * 0.34,
                height: stroke,
                backgroundColor: color,
                left: size * 0.33,
                bottom: size * 0.14,
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: smallDot,
                height: smallDot,
                borderRadius: smallDot / 2,
                backgroundColor: color,
                left: size * 0.44,
                bottom: size * 0.04,
              },
            ]}
          />
        </IconFrame>
      );
    }

    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.82,
              height: size * 0.58,
              borderRadius: size * 0.16,
              left: size * 0.09,
              top: size * 0.2,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.42,
              height: stroke,
              backgroundColor: color,
              left: size * 0.12,
              top: size * 0.38,
              transform: [{ rotate: '33deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.42,
              height: stroke,
              backgroundColor: color,
              right: size * 0.12,
              top: size * 0.38,
              transform: [{ rotate: '-33deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (
    name === 'open-outline' ||
    name === 'log-out-outline' ||
    name === 'send' ||
    name === 'cloud-download-outline' ||
    name === 'trending-up-outline'
  ) {
    if (name === 'log-out-outline') {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.absolute,
              commonBorder,
              {
                width: size * 0.34,
                height: size * 0.62,
                left: size * 0.12,
                top: size * 0.19,
                borderRadius: size * 0.12,
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: size * 0.46,
                height: stroke,
                backgroundColor: color,
                left: size * 0.34,
                top: size * 0.47,
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.3,
                height: stroke,
                backgroundColor: color,
                left: size * 0.52,
                top: size * 0.38,
                transform: [{ rotate: '45deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.3,
                height: stroke,
                backgroundColor: color,
                left: size * 0.52,
                top: size * 0.56,
                transform: [{ rotate: '-45deg' }],
              },
            ]}
          />
        </IconFrame>
      );
    }

    if (name === 'cloud-download-outline') {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.absolute,
              {
                width: size * 0.62,
                height: stroke,
                backgroundColor: color,
                left: size * 0.19,
                bottom: size * 0.12,
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: stroke,
                height: size * 0.4,
                backgroundColor: color,
                left: size * 0.47,
                top: size * 0.16,
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.24,
                height: stroke,
                backgroundColor: color,
                left: size * 0.36,
                top: size * 0.44,
                transform: [{ rotate: '45deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.24,
                height: stroke,
                backgroundColor: color,
                left: size * 0.48,
                top: size * 0.44,
                transform: [{ rotate: '-45deg' }],
              },
            ]}
          />
        </IconFrame>
      );
    }

    if (name === 'send') {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.72,
                height: stroke,
                backgroundColor: color,
                left: size * 0.14,
                top: size * 0.28,
                transform: [{ rotate: '-25deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.42,
                height: stroke,
                backgroundColor: color,
                left: size * 0.14,
                top: size * 0.56,
                transform: [{ rotate: '18deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: stroke,
                height: size * 0.34,
                backgroundColor: color,
                left: size * 0.44,
                top: size * 0.36,
                transform: [{ rotate: '18deg' }],
              },
            ]}
          />
        </IconFrame>
      );
    }

    if (name === 'trending-up-outline') {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.32,
                height: stroke,
                backgroundColor: color,
                left: size * 0.08,
                top: size * 0.66,
                transform: [{ rotate: '-28deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.28,
                height: stroke,
                backgroundColor: color,
                left: size * 0.33,
                top: size * 0.54,
                transform: [{ rotate: '18deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.36,
                height: stroke,
                backgroundColor: color,
                left: size * 0.5,
                top: size * 0.36,
                transform: [{ rotate: '-42deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.2,
                height: stroke,
                backgroundColor: color,
                right: size * 0.08,
                top: size * 0.18,
                transform: [{ rotate: '45deg' }],
              },
            ]}
          />
          <View
            style={[
              styles.chevronLine,
              {
                width: size * 0.2,
                height: stroke,
                backgroundColor: color,
                right: size * 0.02,
                top: size * 0.24,
                transform: [{ rotate: '-45deg' }],
              },
            ]}
          />
        </IconFrame>
      );
    }

    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.52,
              height: size * 0.52,
              left: size * 0.14,
              top: size * 0.34,
              borderRadius: size * 0.1,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.48,
              height: stroke,
              backgroundColor: color,
              right: size * 0.16,
              top: size * 0.18,
              transform: [{ rotate: '-45deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.chevronLine,
            {
              width: size * 0.24,
              height: stroke,
              backgroundColor: color,
              right: size * 0.08,
              top: size * 0.18,
              transform: [{ rotate: '45deg' }],
            },
          ]}
        />
        <View
          style={[
            styles.chevronLine,
            {
              width: size * 0.24,
              height: stroke,
              backgroundColor: color,
              right: size * 0.08,
              top: size * 0.18,
              transform: [{ rotate: '-45deg' }],
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (name === 'scan-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View style={[styles.absolute, { width: size * 0.26, height: stroke, backgroundColor: color, left: 0, top: 0 }]} />
        <View style={[styles.absolute, { width: stroke, height: size * 0.26, backgroundColor: color, left: 0, top: 0 }]} />
        <View style={[styles.absolute, { width: size * 0.26, height: stroke, backgroundColor: color, right: 0, top: 0 }]} />
        <View style={[styles.absolute, { width: stroke, height: size * 0.26, backgroundColor: color, right: 0, top: 0 }]} />
        <View style={[styles.absolute, { width: size * 0.26, height: stroke, backgroundColor: color, left: 0, bottom: 0 }]} />
        <View style={[styles.absolute, { width: stroke, height: size * 0.26, backgroundColor: color, left: 0, bottom: 0 }]} />
        <View style={[styles.absolute, { width: size * 0.26, height: stroke, backgroundColor: color, right: 0, bottom: 0 }]} />
        <View style={[styles.absolute, { width: stroke, height: size * 0.26, backgroundColor: color, right: 0, bottom: 0 }]} />
      </IconFrame>
    );
  }

  if (name === 'apps') {
    const cell = size * 0.24;

    return (
      <IconFrame size={size} style={style}>
        {[0, 1, 2, 3].map((index) => (
          <View
            key={index}
            style={[
              styles.absolute,
              {
                width: cell,
                height: cell,
                borderRadius: size * 0.06,
                backgroundColor: color,
                left: index % 2 === 0 ? size * 0.12 : size * 0.52,
                top: index < 2 ? size * 0.12 : size * 0.52,
              },
            ]}
          />
        ))}
      </IconFrame>
    );
  }

  if (name === 'albums-outline') {
    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.56,
              height: size * 0.56,
              left: size * 0.26,
              top: size * 0.16,
              borderRadius: size * 0.1,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.56,
              height: size * 0.56,
              left: size * 0.12,
              top: size * 0.3,
              borderRadius: size * 0.1,
            },
          ]}
        />
      </IconFrame>
    );
  }

  if (
    name === 'people' ||
    name === 'people-outline' ||
    name === 'person-add-outline' ||
    name === 'phone-portrait-outline'
  ) {
    if (name === 'phone-portrait-outline') {
      return (
        <IconFrame size={size} style={style}>
          <View
            style={[
              styles.absolute,
              commonBorder,
              {
                width: size * 0.44,
                height: size * 0.74,
                left: size * 0.28,
                top: size * 0.12,
                borderRadius: size * 0.12,
              },
            ]}
          />
          <View
            style={[
              styles.absolute,
              {
                width: smallDot,
                height: smallDot,
                borderRadius: smallDot / 2,
                backgroundColor: color,
                left: size * 0.46,
                bottom: size * 0.16,
              },
            ]}
          />
        </IconFrame>
      );
    }

    return (
      <IconFrame size={size} style={style}>
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.28,
              height: size * 0.28,
              borderRadius: size,
              left: size * 0.12,
              top: size * 0.08,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            commonBorder,
            {
              width: size * 0.22,
              height: size * 0.22,
              borderRadius: size,
              right: size * 0.1,
              top: size * 0.14,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.34,
              height: size * 0.24,
              borderLeftWidth: stroke,
              borderRightWidth: stroke,
              borderTopWidth: stroke,
              borderColor: color,
              borderTopLeftRadius: size * 0.2,
              borderTopRightRadius: size * 0.2,
              left: size * 0.08,
              bottom: size * 0.08,
            },
          ]}
        />
        <View
          style={[
            styles.absolute,
            {
              width: size * 0.28,
              height: size * 0.2,
              borderLeftWidth: stroke,
              borderRightWidth: stroke,
              borderTopWidth: stroke,
              borderColor: color,
              borderTopLeftRadius: size * 0.18,
              borderTopRightRadius: size * 0.18,
              right: size * 0.04,
              bottom: size * 0.12,
            },
          ]}
        />
        {name === 'person-add-outline' ? (
          <>
            <View
              style={[
                styles.absolute,
                {
                  width: stroke,
                  height: size * 0.26,
                  backgroundColor: color,
                  right: 0,
                  top: size * 0.34,
                },
              ]}
            />
            <View
              style={[
                styles.absolute,
                {
                  width: size * 0.26,
                  height: stroke,
                  backgroundColor: color,
                  right: -size * 0.12,
                  top: size * 0.46,
                },
              ]}
            />
          </>
        ) : null}
      </IconFrame>
    );
  }

  return iconText('\u2022', size, color, style, '700');
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  textIcon: {
    textAlign: 'center',
    includeFontPadding: false,
  },
  absolute: {
    position: 'absolute',
  },
  dot: {
    position: 'absolute',
    left: '50%',
    marginLeft: -2,
  },
  line: {
    position: 'absolute',
    borderRadius: 999,
  },
  lineCenter: {
    position: 'absolute',
    left: '50%',
    top: '50%',
    borderRadius: 999,
  },
  chevronLine: {
    position: 'absolute',
    borderRadius: 999,
  },
  innerLabel: {
    textAlign: 'center',
    includeFontPadding: false,
  },
});
