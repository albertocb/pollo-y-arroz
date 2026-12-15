import { Text, TextProps } from 'react-native';
import { typography, useTheme } from '../theme/theme';

type Variant = keyof typeof typography;

export function AppText({ variant = 'body', secondary, style, ...rest }: TextProps & { variant?: Variant; secondary?: boolean }) {
    const { colors } = useTheme();
    return <Text style={[typography[variant], { color: secondary ? colors.textSecondary : colors.text }, style]} {...rest} />;
}
