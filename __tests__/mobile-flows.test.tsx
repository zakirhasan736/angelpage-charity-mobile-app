import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Alert } from 'react-native';
import { AccountScreen } from '../src/screens/AccountScreens';
import { FavoritesScreen } from '../src/screens/DiscoverScreens';
import { CheckoutScreen } from '../src/screens/CommerceScreens';
import { AdminScreen } from '../src/screens/AdminScreen';
import { ProfileTools } from '../src/components/AccountTools';
import { Button, Field, Notice } from '../src/components/ui';
import { useResource } from '../src/hooks/useResource';
import { api } from '../src/services/api';
import { deleteAccount } from '../src/services/auth';
import {
  createOrder,
  updateOrderStatus,
  fetchAdminPanels,
} from '../src/services/commerce';
import { presentPayment } from '../src/lib/pay';

let mockState: any;
const mockDispatch = jest.fn();
const mockNavigation = {
  navigate: jest.fn(),
  reset: jest.fn(),
  canGoBack: () => true,
  goBack: jest.fn(),
};
jest.mock('../src/store', () => ({
  useAppSelector: (selector: any) => selector(mockState),
  useAppDispatch: () => mockDispatch,
  setUser: (payload: any) => ({ type: 'session/setUser', payload }),
}));
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  useRoute: () => ({ name: 'Account' }),
  useFocusEffect: (callback: any) =>
    require('react').useEffect(callback, [callback]),
}));
jest.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));
jest.mock('react-native-vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('@stripe/stripe-react-native', () => ({
  usePaymentSheet: () => ({}),
}));
jest.mock('../src/components/CameraStudio', () => ({
  CaptureActions: () => null,
  VoiceNoteButton: () => null,
}));
jest.mock('../src/services/realtime', () => ({
  joinConversation: jest.fn(),
  leaveConversation: jest.fn(),
  onRealtime: () => jest.fn(),
}));
jest.mock('../src/services/auth', () => ({
  deleteAccount: jest.fn().mockResolvedValue({}),
  saveSession: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/services/catalog', () => ({}));
jest.mock('../src/services/api', () => ({
  api: {
    get: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
    post: jest.fn(),
    delete: jest.fn(),
  },
  errorMessage: (error: Error, fallback: string) => error?.message || fallback,
  listOf: (data: any, key: string) => data[key] || [],
}));
jest.mock('../src/services/commerce', () => ({
  fetchOverview: jest
    .fn()
    .mockResolvedValue({
      seller: { revenue: 40, itemsSold: 1, charityProfit: 36 },
      period: 'week',
    }),
  fetchFavorites: jest.fn().mockResolvedValue({ products: [], charities: [] }),
  fetchAdminPanels: jest.fn(),
  createOrder: jest.fn(),
  updateOrderStatus: jest.fn(),
  saveLocalCart: jest.fn().mockResolvedValue(undefined),
}));
jest.mock('../src/lib/pay', () => ({
  isPaymentConfigured: () => true,
  presentPayment: jest.fn(),
}));

let tree: TestRenderer.ReactTestRenderer;
async function render(element: React.ReactElement) {
  await act(async () => {
    tree = TestRenderer.create(element);
  });
  return tree;
}
async function press(label: string) {
  const button = tree.root
    .findAllByType(Button)
    .find(node => node.props.label === label);
  if (!button) throw new Error(`Button missing: ${label}`);
  await act(async () => {
    await button.props.onPress();
  });
}
const user = {
  id: 'u1',
  role: 'USER',
  name: 'Test User',
  email: 'test@example.com',
  token: 'token',
  refreshToken: 'refresh',
};
beforeEach(() => {
  jest.clearAllMocks();
  mockState = { session: { user }, cart: { lines: [] } };
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
});

test('guest favourites show a sign-in action instead of a permanent spinner', async () => {
  mockState.session.user = null;
  await render(
    <FavoritesScreen navigation={mockNavigation as any} route={{} as any} />,
  );
  await press('Sign in');
  expect(mockNavigation.navigate).toHaveBeenCalledWith('Login');
});

test('account deletion only runs after destructive confirmation', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await render(
    <AccountScreen navigation={mockNavigation as any} route={{} as any} />,
  );
  await press('Delete account');
  expect(deleteAccount).not.toHaveBeenCalled();
  const actions = alert.mock.calls[0][2]!;
  expect(actions[0].style).toBe('cancel');
  await act(async () => {
    await actions[1].onPress?.();
  });
  expect(deleteAccount).toHaveBeenCalledTimes(1);
  alert.mockRestore();
});

test('charity profile fetch uses the charity endpoint', async () => {
  (api.get as jest.Mock).mockResolvedValue({
    data: {
      user: {
        firstName: 'Charity',
        email: 'charity@example.com',
        addresses: [],
      },
    },
  });
  await render(<ProfileTools user={{ ...user, role: 'CHARITY' }} />);
  expect(api.get).toHaveBeenCalledWith('/charity/profile');
  expect(api.get).not.toHaveBeenCalledWith('/users/profile');
});

test('admin metadata failure exposes no privileged queues', async () => {
  mockState.session.user = { ...user, role: 'OPS_ADMIN' };
  (fetchAdminPanels as jest.Mock).mockRejectedValue(new Error('Not allowed'));
  await render(<AdminScreen />);
  expect(api.get).not.toHaveBeenCalled();
  expect(
    tree.root
      .findAllByType(Notice)
      .some(node => node.props.text === 'Not allowed'),
  ).toBe(true);
});

test('operations admin only loads a permitted orders queue', async () => {
  mockState.session.user = { ...user, role: 'OPS_ADMIN' };
  (fetchAdminPanels as jest.Mock).mockResolvedValue({
    permissions: ['operations'],
  });
  (api.get as jest.Mock).mockResolvedValue({ data: { orders: [], total: 0 } });
  await render(<AdminScreen />);
  expect(api.get).toHaveBeenCalledWith('/admin/operations/orders', {
    params: { page: 1, limit: 25 },
  });
  expect(api.get).not.toHaveBeenCalledWith(
    '/products/admin/pending-review',
    expect.anything(),
  );
});

test('a delayed older response cannot replace the latest resource', async () => {
  let resolveOld!: (value: string) => void;
  const oldLoad = () =>
    new Promise<string>(resolve => {
      resolveOld = resolve;
    });
  const newLoad = jest.fn().mockResolvedValue('new');
  let current: any;
  function Harness({ load }: { load: () => Promise<string> }) {
    current = useResource(load);
    return null;
  }
  await render(<Harness load={oldLoad} />);
  await act(async () => {
    tree.update(<Harness load={newLoad} />);
  });
  await act(async () => {
    resolveOld('old');
  });
  expect(current.data).toBe('new');
  expect(current.loading).toBe(false);
});

test('resource retry clears an error and restores content', async () => {
  const load = jest
    .fn()
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce('restored');
  let current: any;
  function Harness() {
    current = useResource(load);
    return null;
  }
  await render(<Harness />);
  expect(current.error).toBe('Offline');
  await act(async () => {
    await current.reload();
  });
  expect(current.error).toBe('');
  expect(current.data).toBe('restored');
});

test('confirmation retry does not create another order or present payment twice', async () => {
  mockState.cart.lines = [
    { product: { _id: 'p1', name: 'Coat', price: 40 }, quantity: 1 },
  ];
  (createOrder as jest.Mock).mockResolvedValue({
    clientSecret: 'pi_test_secret_test',
    order: { _id: 'order1' },
  });
  (presentPayment as jest.Mock).mockResolvedValue('pi_test');
  (updateOrderStatus as jest.Mock)
    .mockRejectedValueOnce(new Error('Offline'))
    .mockResolvedValueOnce({});
  await render(
    <CheckoutScreen navigation={mockNavigation as any} route={{} as any} />,
  );
  for (const [label, value] of [
    ['Address', '123 Main St'],
    ['City', 'Hartford'],
    ['ZIP / Postcode', '06103'],
  ]) {
    await act(async () => {
      tree.root
        .findAllByType(Field)
        .find(field => field.props.label === label)!
        .props.onChangeText(value);
    });
  }
  await press('Pay now');
  expect(createOrder).toHaveBeenCalledTimes(1);
  expect(presentPayment).toHaveBeenCalledTimes(1);
  await press('Confirm order');
  expect(createOrder).toHaveBeenCalledTimes(1);
  expect(presentPayment).toHaveBeenCalledTimes(1);
  expect(updateOrderStatus).toHaveBeenCalledTimes(2);
  expect(JSON.stringify(tree.toJSON())).toContain('Your order is confirmed');
});
