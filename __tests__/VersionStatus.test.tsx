import { render, screen } from '@testing-library/react-native';
import { VersionStatus } from '../src/components/VersionStatus';

test('says the installed version and whether it is the latest', async () => {
    await render(<VersionStatus installed="0.4.1" status={{ kind: 'latest', daysAgo: 0 }} />);
    expect(screen.getByText(/0\.4\.1/)).toBeTruthy();
    expect(screen.getByText(/(Estás al día|Up to date).*(hoy|today)/)).toBeTruthy();
});

test('says when a newer version is out', async () => {
    await render(<VersionStatus installed="0.4.1" status={{ kind: 'new', version: '0.5.0' }} />);
    expect(screen.getByText(/0\.5\.0/)).toBeTruthy();
});

test('says when it could not be checked yet', async () => {
    await render(<VersionStatus installed="0.4.1" status={{ kind: 'unknown' }} />);
    expect(screen.getByText(/(comprobar|checked)/)).toBeTruthy();
});
