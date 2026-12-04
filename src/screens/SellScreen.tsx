import React, { useEffect, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import {
  Avatar,
  BottomBar,
  Button,
  Card,
  Chip,
  Empty,
  Field,
  KeyValue,
  ListSkeleton,
  Notice,
  OptionCard,
  Screen,
  SearchBar,
  SplitBar,
  StepIndicator,
  Txt,
} from '../components/ui';
import { CaptureActions, VoiceNoteButton } from '../components/CameraStudio';
import { colors, fonts, radius, space, type } from '../theme';
import { CONDITIONS, FULFILLMENT } from '../content/site';
import { calculateProfitSplit, money } from '../lib/money';
import { analyzeListingPhoto, fetchCategories, fetchCharities, generateBrandedImages } from '../services/catalog';
import { createListing, uploadGallery } from '../services/commerce';
import { errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { Category } from '../constants/categories';
import type { Charity, LocalFile } from '../types';
import type { RootStackParamList } from '../navigation/types';

const STEPS = ['Photos', 'Details', 'Price & cause'];
const SHARES = [0, 25, 50];
const FULFILLMENT_ICONS: Record<string, string> = {
  uk_shipping: 'truck-outline',
  personal_delivery: 'car-outline',
  self_collect: 'hand-extended-outline',
  local_only: 'map-marker-radius-outline',
};
const MAX_PHOTOS = 8;

export function SellScreen({ navigation, route }: NativeStackScreenProps<RootStackParamList, 'Sell'>) {
  const user = useAppSelector(state => state.session.user);
  const [step, setStep] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [charities, setCharities] = useState<Charity[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [condition, setCondition] = useState<string>(CONDITIONS[2]);
  const [brand, setBrand] = useState('');
  const [size, setSize] = useState('');
  const [description, setDescription] = useState('');
  const [charityId, setCharityId] = useState(route.params?.charityId || '');
  const [pinned, setPinned] = useState<Charity | null>(route.params?.charityId ? { _id: route.params.charityId, charityName: route.params.charityName } : null);
  const [fulfillment, setFulfillment] = useState<(typeof FULFILLMENT)[number]['id']>('uk_shipping');
  const [images, setImages] = useState<LocalFile[]>([]);
  const [videos, setVideos] = useState<LocalFile[]>([]);
  const [price, setPrice] = useState('');
  const [sellerShare, setSellerShare] = useState('0');
  const [error, setError] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [aiBusy, setAiBusy] = useState('');
  const [hint, setHint] = useState('');
  const [done, setDone] = useState<'LIVE' | 'DRAFT' | null>(null);
  const [charitySearch, setCharitySearch] = useState('');
  const [charityPage, setCharityPage] = useState(1);
  const [charityPages, setCharityPages] = useState(1);
  const [charityBusy, setCharityBusy] = useState(true);
  const needsCharity = user?.role === 'USER';

  const loadCharities = async (page = 1, search = charitySearch) => {
    setCharityBusy(true);
    try {
      const result = await fetchCharities(page, search.trim());
      setCharities(result.charities);
      setCharityPage(page);
      setCharityPages(result.totalPages);
    } catch (reason) {
      setError(errorMessage(reason, 'Charities could not load.'));
    } finally {
      setCharityBusy(false);
    }
  };

  useEffect(() => {
    fetchCategories()
      .then(setCategories)
      .catch(() => undefined);
    fetchCharities(1)
      .then(page => {
        setCharities(page.charities);
        setCharityPages(page.totalPages);
      })
      .catch(reason => setError(errorMessage(reason, 'Charities could not load.')))
      .finally(() => setCharityBusy(false));
  }, []);

  useEffect(() => {
    if (route.params?.charityId) {
      setCharityId(route.params.charityId);
      setPinned({ _id: route.params.charityId, charityName: route.params.charityName });
    }
  }, [route.params?.charityId, route.params?.charityName]);

  const selectedCharity = charities.find(item => item._id === charityId) || (pinned?._id === charityId ? pinned : undefined);
  const split = calculateProfitSplit(Number(price) || 0, Number(sellerShare) || 0);
  const subs = categories.find(item => item.id === category)?.subCategories || [];

  const validate = (upTo: number) => {
    if (upTo >= 0 && images.length === 0) return 'Add at least one photo.';
    if (upTo >= 1 && (!title.trim() || !category)) return 'Add a title and choose a category.';
    if (upTo >= 2) {
      if (!Number.isFinite(Number(price)) || Number(price) <= 0) return 'Add a price.';
      if (!Number.isFinite(Number(sellerShare)) || Number(sellerShare) < 0 || Number(sellerShare) > 100) return 'Choose a seller share between 0 and 100.';
      if (needsCharity && !charityId) return 'Choose the charity this sale supports.';
    }
    return '';
  };

  const next = () => {
    const problem = validate(step);
    if (problem) {
      setError(problem);
      return;
    }
    setError('');
    setStep(step + 1);
  };

  const reset = () => {
    setTitle('');
    setPrice('');
    setDescription('');
    setBrand('');
    setSize('');
    setImages([]);
    setVideos([]);
    setStep(0);
    setDone(null);
  };

  const submit = async (status: 'DRAFT' | 'LIVE') => {
    if (!user) {
      navigation.navigate('Login', { intent: 'sell' });
      return;
    }
    if (busy) return;
    const problem = status === 'LIVE' ? validate(2) : !title.trim() ? 'Add a title before saving a draft.' : '';
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError('');
    try {
      await createListing(
        {
          name: title.trim(),
          price: String(Number(price) || 0),
          charityProfit: String(split.charityProfit),
          sellerProfit: String(split.sellerProfit),
          sellerSharePercent: String(Number(sellerShare) || 0),
          category,
          subcategory,
          condition,
          brand,
          size,
          additionalInfo: description,
          selectedCharityName: selectedCharity?.charityName || '',
          selectedCharityId: charityId,
          charity: charityId,
          fulfillmentType: fulfillment,
          status,
          dimensions: JSON.stringify({ height: '', width: '', depth: '' }),
        },
        images,
        videos,
      );
      setDone(status);
    } catch (reason) {
      setError(errorMessage(reason, 'The listing could not be saved.'));
    } finally {
      setBusy(false);
    }
  };

  if (!user)
    return (
      <Screen title="Sell">
        <Empty icon="tag-heart-outline" title="Sell something. Support a cause." body="Sign in to create and manage your listings." action="Sign in" onAction={() => navigation.navigate('Login', { intent: 'sell' })} secondary="Create an account" onSecondary={() => navigation.navigate('Register', { intent: 'sell' })} />
      </Screen>
    );

  if (done)
    return (
      <Screen header="none" background={colors.white}>
        <View style={styles.success}>
          <View style={styles.successHalo}>
            <View style={styles.successIcon}>
              <Icon name={done === 'LIVE' ? 'check' : 'content-save-outline'} size={42} color={colors.white} />
            </View>
          </View>
          <Txt variant="eyebrow" center>
            {done === 'LIVE' ? 'Listing submitted' : 'Draft saved'}
          </Txt>
          <Txt variant="display" center>
            {done === 'LIVE' ? 'Thank you for giving it a second life' : 'Saved for later'}
          </Txt>
          <Txt variant="body" center>
            {done === 'LIVE' ? 'Your listing is being reviewed and will go live shortly. Check My listings for its status.' : 'Finish it any time from My listings.'}
          </Txt>
          {done === 'LIVE' && Number(price) > 0 ? (
            <Card tone="soft" style={styles.successCard}>
              <KeyValue label="Price" value={money(price)} />
              <KeyValue label={`To ${selectedCharity?.charityName || 'charity'}`} value={money(split.charityProfit)} strong last />
            </Card>
          ) : null}
          <Button label="View my listings" icon="tag-outline" onPress={() => navigation.navigate('AccountSection', { section: 'listings', title: 'My listings' })} />
          <Button label="List another item" tone="ghost" icon="plus" onPress={reset} />
          <Button label="Done" tone="link" onPress={() => navigation.navigate('Home')} />
        </View>
      </Screen>
    );

  return (
    <Screen
      title="Sell an item"
      footer={
        <BottomBar>
          <View style={styles.footer}>
            {step > 0 ? <Button label="Back" tone="ghost" onPress={() => setStep(step - 1)} style={styles.back} /> : <Button label="Save draft" tone="ghost" onPress={() => submit('DRAFT')} disabled={busy} style={styles.back} />}
            {step < 2 ? <Button label="Continue" iconRight="arrow-right" onPress={next} style={styles.flex} /> : <Button label="Publish listing" icon="check" loading={busy} onPress={() => submit('LIVE')} style={styles.flex} />}
          </View>
        </BottomBar>
      }
    >
      <View style={styles.pad}>
        <StepIndicator
          steps={STEPS}
          current={step}
          onStep={index => {
            setError('');
            setStep(index);
          }}
        />
        {error ? <Notice text={error} style={styles.mt16} /> : null}
        {note ? <Notice text={note} tone="ok" style={styles.mt16} /> : null}

        {step === 0 ? (
          <>
            <Txt variant="h1" style={styles.heading}>
              Show it off
            </Txt>
            <Txt variant="small" style={styles.mb16}>
              Bright, clear photos sell faster. The first photo is your cover.
            </Txt>
            {images.length ? (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.photos}>
                {images.map((file, index) => (
                  <View key={file.uri} style={styles.photo}>
                    <Image source={{ uri: file.uri }} style={styles.photoImage} />
                    {index === 0 ? (
                      <View style={styles.cover}>
                        <Text style={styles.coverText}>Cover</Text>
                      </View>
                    ) : null}
                    <Pressable accessibilityRole="button" accessibilityLabel={`Remove photo ${index + 1}`} onPress={() => setImages(images.filter(item => item.uri !== file.uri))} style={styles.remove}>
                      <Icon name="close" size={14} color={colors.white} />
                    </Pressable>
                    {index > 0 ? (
                      <Pressable accessibilityRole="button" accessibilityLabel="Make cover photo" onPress={() => setImages([file, ...images.filter(item => item.uri !== file.uri)])} style={styles.makeCover}>
                        <Icon name="star-outline" size={14} color={colors.white} />
                      </Pressable>
                    ) : null}
                  </View>
                ))}
              </ScrollView>
            ) : (
              <View style={styles.dropzone}>
                <View style={styles.dropIcon}>
                  <Icon name="camera-plus-outline" size={34} color={colors.primary} />
                </View>
                <Txt variant="h3">Add up to {MAX_PHOTOS} photos</Txt>
                <Txt variant="caption">Front, back, labels and any marks</Txt>
              </View>
            )}
            <CaptureActions
              onPhoto={file => (images.length >= MAX_PHOTOS ? setError(`You can add up to ${MAX_PHOTOS} photos.`) : setImages([...images, file]))}
              onVideo={file => setVideos([file])}
            />
            <Card tone="soft" style={styles.mt16}>
              <Txt variant="h3">Branded catalogue photos</Txt>
              <Txt variant="caption">Add a photo or a short hint. AI makes a front, three-quarter, and detail shot, then adds them to this listing.</Txt>
              <Field label="Product hint" value={hint} onChangeText={setHint} placeholder="Navy wool coat, size M" />
              <Button
                label={aiBusy === 'photos' ? 'Creating photos…' : 'Generate 3 branded photos'}
                tone="secondary"
                style={styles.mt12}
                loading={aiBusy === 'photos'}
                onPress={async () => {
                  const cover = images.find(file => !file.uri.startsWith('https://')) || null;
                  if (!cover && hint.trim().length < 3) {
                    setError('Add a photo or describe the product first.');
                    return;
                  }
                  setError('');
                  setAiBusy('photos');
                  try {
                    const result = await generateBrandedImages(cover, hint.trim());
                    const next = (result.images || [])
                      .filter(image => image.url)
                      .map(image => ({ uri: String(image.url), type: 'image/jpeg', name: `angelpage-${image.angle || 'photo'}.jpg` }));
                    if (!next.length) {
                      setError('The photos were created, but they were not saved. Check Cloudinary on the API.');
                      return;
                    }
                    setImages(current => [...current, ...next].slice(0, MAX_PHOTOS));
                    setNote('Three branded photos were added and will upload with the listing.');
                  } catch (reason) {
                    setError(errorMessage(reason, 'Branded photos could not be created.'));
                  } finally {
                    setAiBusy('');
                  }
                }}
              />
              {images[0] ? (
                <Button
                  label={aiBusy === 'copy' ? 'Reading the photo…' : 'Write title, size and description'}
                  tone="ghost"
                  style={styles.mt12}
                  loading={aiBusy === 'copy'}
                  onPress={async () => {
                    const cover = images.find(file => !file.uri.startsWith('https://')) || images[0];
                    setError('');
                    setAiBusy('copy');
                    try {
                      const result = await analyzeListingPhoto(cover);
                      if (result.title) setTitle(result.title);
                      if (result.brand) setBrand(result.brand);
                      if (result.size) setSize(result.size);
                      if (result.additionalInfo) setDescription(result.additionalInfo);
                      if (result.condition) setCondition(result.condition);
                      const match = (left?: string, right?: string) => String(left || '').trim().toLowerCase() === String(right || '').trim().toLowerCase();
                      const cat = categories.find(item => match(item.id, result.category) || match(item.name, result.category));
                      if (cat) {
                        setCategory(cat.id);
                        const sub = cat.subCategories.find(item => match(item.id, result.subcategory) || match(item.name, result.subcategory));
                        if (sub) setSubcategory(sub.id);
                      }
                      setNote('Review the title, size and description on the next step.');
                      setStep(1);
                    } catch (reason) {
                      setError(errorMessage(reason, 'The photo could not be read.'));
                    } finally {
                      setAiBusy('');
                    }
                  }}
                />
              ) : null}
            </Card>
            {videos.length ? (
              <View style={styles.videoRow}>
                <Icon name="video-outline" size={20} color={colors.primary} />
                <Txt variant="smallStrong" style={styles.flex}>
                  1 video added
                </Txt>
                <Button label="Remove" tone="link" size="sm" onPress={() => setVideos([])} />
              </View>
            ) : null}
            <Card tone="soft" style={styles.mt16}>
              <View style={styles.voiceRow}>
                <View style={styles.flex}>
                  <Txt variant="h3">Prefer to talk?</Txt>
                  <Txt variant="caption">Record a voice note about the item. It saves to your gallery.</Txt>
                </View>
              </View>
              <View style={styles.mt12}>
                <VoiceNoteButton
                  onFile={async file => {
                    try {
                      await uploadGallery(file, title || 'Voice note', description, 'reel');
                      setNote('Voice note saved to your gallery.');
                    } catch (reason) {
                      setError(errorMessage(reason, 'The voice note stayed on this phone. The gallery did not accept it.'));
                    }
                  }}
                />
              </View>
            </Card>
          </>
        ) : null}

        {step === 1 ? (
          <>
            <Txt variant="h1" style={styles.heading}>
              Tell buyers about it
            </Txt>
            <Field label="Title" value={title} onChangeText={setTitle} placeholder="Navy wool coat" maxLength={80} />
            <Txt variant="label">Category</Txt>
            <View style={styles.wrap}>
              {categories.map(item => (
                <Chip
                  key={item.id}
                  label={item.name}
                  active={category === item.id}
                  onPress={() => {
                    setCategory(item.id);
                    setSubcategory('');
                  }}
                />
              ))}
            </View>
            {subs.length ? (
              <>
                <Txt variant="label">Type</Txt>
                <View style={styles.wrap}>
                  {subs.map(item => (
                    <Chip key={item.id} tone="dark" label={item.name} active={subcategory === item.id} onPress={() => setSubcategory(item.id)} />
                  ))}
                </View>
              </>
            ) : null}
            <Txt variant="label">Condition</Txt>
            <View style={styles.wrap}>
              {CONDITIONS.map(item => (
                <Chip key={item} label={item} active={condition === item} onPress={() => setCondition(item)} />
              ))}
            </View>
            <View style={styles.twoCol}>
              <View style={styles.flex}>
                <Field label="Brand (optional)" value={brand} onChangeText={setBrand} />
              </View>
              <View style={styles.flex}>
                <Field label="Size (optional)" value={size} onChangeText={setSize} />
              </View>
            </View>
            <Field label="Description" value={description} onChangeText={setDescription} multiline placeholder="Fit, measurements, any flaws, why you loved it" hint={`${description.length}/1000`} maxLength={1000} />
            <Txt variant="label">Delivery</Txt>
            <View style={styles.mt8}>
              {FULFILLMENT.map(item => (
                <OptionCard key={item.id} title={item.label} icon={FULFILLMENT_ICONS[item.id] || 'truck-outline'} selected={fulfillment === item.id} onPress={() => setFulfillment(item.id)} />
              ))}
            </View>
          </>
        ) : null}

        {step === 2 ? (
          <>
            <Txt variant="h1" style={styles.heading}>
              Set your price and cause
            </Txt>
            <View style={styles.priceBox}>
              <Text style={styles.currency}>$</Text>
              <Field label="Price" value={price} onChangeText={value => setPrice(value.replace(/[^0-9.]/g, ''))} keyboardType="decimal-pad" placeholder="0.00" />
            </View>
            <Txt variant="label">How much do you keep?</Txt>
            <View style={styles.wrap}>
              {SHARES.map(value => (
                <Chip key={value} label={value ? `Keep ${value}%` : 'Give it all'} active={Number(sellerShare) === value} onPress={() => setSellerShare(String(value))} />
              ))}
            </View>
            <Field label="Or set your share (%)" value={sellerShare} onChangeText={value => setSellerShare(value.replace(/[^0-9]/g, '').slice(0, 3))} keyboardType="number-pad" hint="After the 10% platform fee, the rest goes to charity." />
            <Card tone="dark" style={styles.splitCard}>
              <View style={styles.splitHead}>
                <View>
                  <Txt variant="eyebrow" color={colors.lilac}>
                    Charity receives
                  </Txt>
                  <Text style={styles.splitValue}>{money(split.charityProfit)}</Text>
                </View>
                <View style={styles.right}>
                  <Txt variant="caption" color="rgba(255,255,255,0.7)">
                    You keep
                  </Txt>
                  <Text style={styles.splitKeep}>{money(split.sellerProfit)}</Text>
                </View>
              </View>
              <SplitBar price={Number(price) || 0} sellerSharePercent={Number(sellerShare) || 0} />
            </Card>

            {needsCharity || charities.length ? (
              <>
                <Txt variant="h2" style={styles.heading}>
                  Choose a charity
                </Txt>
                {selectedCharity ? (
                  <Card tone="soft" style={styles.selected}>
                    <Avatar uri={selectedCharity.profileImage} name={selectedCharity.charityName} size={44} />
                    <View style={styles.flex}>
                      <Txt variant="caption">Supporting</Txt>
                      <Txt variant="h3">{selectedCharity.charityName || 'Selected charity'}</Txt>
                    </View>
                    <Icon name="check-circle" size={24} color={colors.primary} />
                  </Card>
                ) : null}
                <SearchBar
                  value={charitySearch}
                  onChangeText={setCharitySearch}
                  onSubmit={() => loadCharities(1, charitySearch)}
                  placeholder="Search charities"
                  style={styles.mb12}
                />
                {charityBusy ? <ListSkeleton rows={3} /> : null}
                {!charityBusy
                  ? charities.map(item => {
                      const on = charityId === item._id;
                      return (
                        <Pressable key={String(item._id)} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => setCharityId(String(item._id))} style={[styles.charity, on && styles.charityOn]}>
                          <Avatar uri={item.profileImage} name={item.charityName} size={40} />
                          <Text style={styles.charityName} numberOfLines={1}>
                            {item.charityName}
                          </Text>
                          <Icon name={on ? 'radiobox-marked' : 'radiobox-blank'} size={22} color={on ? colors.primary : colors.faint} />
                        </Pressable>
                      );
                    })
                  : null}
                {charityPages > 1 ? (
                  <View style={styles.pager}>
                    <Button label="Previous" tone="ghost" size="sm" disabled={charityPage <= 1 || charityBusy} onPress={() => loadCharities(charityPage - 1)} />
                    <Txt variant="caption">
                      Page {charityPage} of {charityPages}
                    </Txt>
                    <Button label="Next" tone="ghost" size="sm" disabled={charityPage >= charityPages || charityBusy} onPress={() => loadCharities(charityPage + 1)} />
                  </View>
                ) : null}
              </>
            ) : null}

            <Card style={styles.mt16}>
              <Txt variant="h3" style={styles.mb12}>
                Summary
              </Txt>
              <KeyValue label="Item" value={title || '—'} />
              <KeyValue label="Photos" value={String(images.length)} />
              <KeyValue label="Condition" value={condition} />
              <KeyValue label="Delivery" value={FULFILLMENT.find(item => item.id === fulfillment)?.label || ''} last />
            </Card>
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  right: { alignItems: 'flex-end' },
  pad: { paddingHorizontal: space.screen, paddingTop: 4 },
  mt8: { marginTop: 8 },
  mt12: { marginTop: 12 },
  mt16: { marginTop: 16 },
  mb12: { marginBottom: 12 },
  mb16: { marginBottom: 16 },
  heading: { marginTop: 24, marginBottom: 6 },
  footer: { flexDirection: 'row', gap: 10 },
  back: { paddingHorizontal: 20 },
  dropzone: { alignItems: 'center', gap: 6, paddingVertical: 34, borderRadius: radius.xl, borderWidth: 2, borderStyle: 'dashed', borderColor: colors.primaryLine, backgroundColor: colors.primaryWash, marginBottom: 16 },
  dropIcon: { width: 68, height: 68, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  photos: { gap: 10, paddingBottom: 16 },
  photo: { width: 120, height: 150, borderRadius: radius.lg, overflow: 'hidden', backgroundColor: colors.primarySoft },
  photoImage: { width: '100%', height: '100%' },
  cover: { position: 'absolute', left: 8, bottom: 8, backgroundColor: colors.primary, paddingHorizontal: 8, paddingVertical: 3, borderRadius: radius.pill },
  coverText: { color: colors.white, fontFamily: fonts.semibold, fontSize: 10.5 },
  remove: { position: 'absolute', top: 6, right: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.glassDark, alignItems: 'center', justifyContent: 'center' },
  makeCover: { position: 'absolute', top: 6, left: 6, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.glassDark, alignItems: 'center', justifyContent: 'center' },
  videoRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.white },
  voiceRow: { flexDirection: 'row', alignItems: 'center' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8, marginBottom: 18 },
  twoCol: { flexDirection: 'row', gap: 12 },
  priceBox: { position: 'relative' },
  currency: { position: 'absolute', right: 18, top: 42, zIndex: 1, ...type.h2, color: colors.faint },
  splitCard: { gap: 16, marginTop: 4 },
  splitHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  splitValue: { fontFamily: fonts.display, fontSize: 34, lineHeight: 40, color: colors.white },
  splitKeep: { fontFamily: fonts.semibold, fontSize: 18, color: colors.white },
  selected: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  charity: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: radius.md, backgroundColor: colors.white, borderWidth: 1.5, borderColor: colors.line, marginBottom: 8 },
  charityOn: { borderColor: colors.primary, backgroundColor: colors.primaryWash },
  charityName: { flex: 1, ...type.bodyStrong },
  pager: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8 },
  success: { flex: 1, paddingHorizontal: space.screen, paddingTop: 72, gap: 12 },
  successHalo: { alignSelf: 'center', width: 132, height: 132, borderRadius: 66, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  successIcon: { width: 88, height: 88, borderRadius: 44, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' },
  successCard: { marginVertical: 8 },
});
