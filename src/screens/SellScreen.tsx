import React, { useEffect, useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { Button, Chip, Field, Notice, Screen } from '../components/ui';
import { CaptureActions, VoiceNoteButton } from '../components/CameraStudio';
import { colors, space } from '../theme';
import { CONDITIONS, FULFILLMENT } from '../content/site';
import { calculateProfitSplit, money } from '../lib/money';
import { fetchCategories, fetchCharities } from '../services/catalog';
import { createListing, uploadGallery } from '../services/commerce';
import { errorMessage } from '../services/api';
import { useAppSelector } from '../store';
import type { Category } from '../constants/categories';
import type { Charity, LocalFile } from '../types';
import type { RootStackParamList } from '../navigation/types';

type Step = 'details' | 'photos' | 'price';

export function SellScreen({ navigation }: NativeStackScreenProps<RootStackParamList, 'Sell'>) {
  const user = useAppSelector(state => state.session.user);
  const [step, setStep] = useState<Step>('details');
  const [categories, setCategories] = useState<Category[]>([]);
  const [charities, setCharities] = useState<Charity[]>([]);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState('');
  const [subcategory, setSubcategory] = useState('');
  const [condition, setCondition] = useState(CONDITIONS[2]);
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [charityId, setCharityId] = useState('');
  const [fulfillment, setFulfillment] = useState<(typeof FULFILLMENT)[number]['id']>('uk_shipping');
  const [images, setImages] = useState<LocalFile[]>([]);
  const [videos, setVideos] = useState<LocalFile[]>([]);
  const [price, setPrice] = useState('');
  const [sellerShare, setSellerShare] = useState('0');
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => undefined);
    fetchCharities(1).then(page => setCharities(page.charities)).catch(() => undefined);
  }, []);

  const selectedCharity = charities.find(item => item._id === charityId);
  const split = calculateProfitSplit(Number(price) || 0, Number(sellerShare) || 0);
  const subs = categories.find(item => item.id === category)?.subCategories || [];

  const submit = async (status: 'DRAFT' | 'LIVE') => {
    if (!user) {
      navigation.navigate('Login', { intent: 'sell' });
      return;
    }
    if (!title.trim() || !category || images.length === 0 || !price) {
      setError('Add a title, category, at least one photo, and a price.');
      return;
    }
    if (user.role === 'USER' && !charityId) {
      setError('Choose the charity this sale supports.');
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
      setMessage(status === 'LIVE' ? 'Your item is listed.' : 'Draft saved.');
      setStep('details');
    } catch (reason) {
      setError(errorMessage(reason, 'The listing could not be saved.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen>
      <View style={styles.pad}>
        <Text style={styles.title}>Sell an item</Text>
        <Text style={styles.sub}>Photos, a short video, and a voice note use the same camera and microphone as the listing tools.</Text>
        <View style={styles.steps}>
          {(['details', 'photos', 'price'] as Step[]).map(item => (
            <Pressable key={item} onPress={() => setStep(item)} style={[styles.step, step === item && styles.stepOn]}>
              <Text style={[styles.stepText, step === item && styles.stepTextOn]}>{item}</Text>
            </Pressable>
          ))}
        </View>
        {error ? <Notice text={error} /> : null}
        {message ? <Notice text={message} tone="ok" /> : null}

        {step === 'details' ? (
          <>
            <Field label="Title" value={title} onChangeText={setTitle} placeholder="Navy wool coat" />
            <Text style={styles.label}>Category</Text>
            <View style={styles.wrap}>
              {categories.map(item => (
                <Chip key={item.id} label={item.name} active={category === item.id} onPress={() => { setCategory(item.id); setSubcategory(''); }} />
              ))}
            </View>
            {subs.length ? (
              <View style={styles.wrap}>
                {subs.map(item => <Chip key={item.id} label={item.name} active={subcategory === item.id} onPress={() => setSubcategory(item.id)} />)}
              </View>
            ) : null}
            <Text style={styles.label}>Condition</Text>
            <View style={styles.wrap}>
              {CONDITIONS.map(item => <Chip key={item} label={item} active={condition === item} onPress={() => setCondition(item)} />)}
            </View>
            <Field label="Brand" value={brand} onChangeText={setBrand} />
            <Field label="Description" value={description} onChangeText={setDescription} multiline />
            <Text style={styles.label}>Fulfilment</Text>
            <View style={styles.wrap}>
              {FULFILLMENT.map(item => <Chip key={item.id} label={item.label} active={fulfillment === item.id} onPress={() => setFulfillment(item.id)} />)}
            </View>
            {user?.role !== 'CHARITY' ? (
              <>
                <Text style={styles.label}>Charity</Text>
                {charities.slice(0, 8).map(item => (
                  <Pressable key={item._id} style={[styles.charity, charityId === item._id && styles.charityOn]} onPress={() => setCharityId(String(item._id))}>
                    <Text style={styles.charityText}>{item.charityName}</Text>
                  </Pressable>
                ))}
              </>
            ) : null}
            <Button label="Next: photos" onPress={() => setStep('photos')} />
          </>
        ) : null}

        {step === 'photos' ? (
          <>
            <CaptureActions
              onPhoto={file => setImages(current => [...current, file].slice(0, 10))}
              onVideo={file => setVideos(current => [...current, file].slice(0, 2))}
            />
            <View style={styles.voiceRow}>
              <VoiceNoteButton
                onFile={async file => {
                  if (!user) return;
                  try {
                    await uploadGallery(file, title || 'Voice note', description, 'reel');
                    setMessage('Voice note saved to your gallery.');
                  } catch (reason) {
                    setError(errorMessage(reason, 'The voice note stayed on this phone. The gallery did not accept it.'));
                  }
                }}
              />
            </View>
            <View style={styles.previewRow}>
              {images.map(file => <Image key={file.uri} source={{ uri: file.uri }} style={styles.thumb} />)}
            </View>
            <Text style={styles.meta}>{images.length} photos · {videos.length} videos</Text>
            <Button label="Next: price" onPress={() => setStep('price')} />
          </>
        ) : null}

        {step === 'price' ? (
          <>
            <Field label="Price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" placeholder="40" />
            <Field label="Percent you keep, after the 10% fee" value={sellerShare} onChangeText={setSellerShare} keyboardType="number-pad" />
            <View style={styles.split}>
              <Text style={styles.meta}>Charity {money(split.charityProfit)}</Text>
              <Text style={styles.meta}>You {money(split.sellerProfit)}</Text>
              <Text style={styles.meta}>Fee {money(split.platformFee)}</Text>
            </View>
            <Button label="List item" onPress={() => submit('LIVE')} loading={busy} />
            <View style={styles.gap} />
            <Button label="Save draft" tone="ghost" onPress={() => submit('DRAFT')} />
          </>
        ) : null}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  pad: { padding: space.screen },
  title: { fontSize: 28, fontWeight: '700', color: colors.ink },
  sub: { marginTop: 6, marginBottom: 12, color: colors.muted, lineHeight: 20 },
  steps: { flexDirection: 'row', gap: 8, marginBottom: 14 },
  step: { paddingHorizontal: 12, height: 34, borderRadius: 17, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, justifyContent: 'center' },
  stepOn: { backgroundColor: colors.primary },
  stepText: { color: colors.body, fontWeight: '700', textTransform: 'capitalize' },
  stepTextOn: { color: colors.white },
  label: { marginBottom: 8, marginTop: 4, color: colors.body, fontWeight: '700' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 12 },
  charity: { padding: 12, borderRadius: 14, backgroundColor: colors.white, borderWidth: 1, borderColor: colors.line, marginBottom: 8 },
  charityOn: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
  charityText: { color: colors.ink, fontWeight: '600' },
  previewRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 12 },
  thumb: { width: 72, height: 72, borderRadius: 12 },
  meta: { color: colors.body, marginBottom: 8 },
  split: { marginBottom: 12 },
  gap: { height: 10 },
  voiceRow: { marginTop: 10 },
});
