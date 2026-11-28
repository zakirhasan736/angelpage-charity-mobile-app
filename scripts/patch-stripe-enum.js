/**
 * Xcode 27 rejects STPPaymentStatus when the ObjC forward declaration uses
 * NSUInteger and the Swift enum uses Int. Match the signed underlying type.
 */
const fs = require('fs');
const path = require('path');

const file = path.join(
  __dirname,
  '..',
  'node_modules',
  '@stripe',
  'stripe-react-native',
  'ios',
  'StripeSwiftInterop.h',
);

if (!fs.existsSync(file)) {
  process.exit(0);
}

const source = fs.readFileSync(file, 'utf8');
const patched = source.replace(
  'typedef NS_ENUM(NSUInteger, STPPaymentStatus);',
  'typedef NS_ENUM(NSInteger, STPPaymentStatus);',
);

if (patched !== source) {
  fs.writeFileSync(file, patched);
  console.log('Patched StripeSwiftInterop.h STPPaymentStatus to NSInteger');
}
