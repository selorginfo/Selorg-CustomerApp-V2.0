import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Header, Icon, ScreenContainer, SearchBar, StateView, Skeleton, useBottomNavHeight } from '../../components';
import { colors, fontFamily, radii } from '../../theme';
import { catalogApi } from '../../services/catalog.service';
import type { ApiCategory } from '../../services/catalog.service';
import type { RootStackParamList } from '../../navigation/types';
import { categoryTileWidth } from '../../utils/responsiveLayout';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export default function CategoriesScreen() {
  // The floating nav overlays the screen, so pad content out from under it.
  const navH = useBottomNavHeight();
  const navigation = useNavigation<Nav>();
  const { width } = useWindowDimensions();
  const tileWidth = { width: categoryTileWidth(width) };
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  // Search is off-screen until the header icon is tapped.
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError(false);
    catalogApi.getCategoriesWithSubcategories({ isActive: true })
      .then(data => setCategories(data || []))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const subsOf = useCallback(
    (c: ApiCategory) =>
      c.children?.map(ch => ({
        id: ch._id,
        name: ch.name,
        // The catalog ships no subcategory artwork, so tiles borrow the
        // parent category's photo rather than showing an empty circle.
        image: ch.image || c.image,
        slug: ch.slug || ch._id,
      }))
      || c.subs?.map(s => ({ id: s, name: s, image: c.image, slug: s }))
      || [],
    [],
  );

  // Match on the category name or any of its subcategories, keeping only the
  // subcategories that matched so the results stay readable.
  const visibleCategories = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return categories;
    return categories.reduce<ApiCategory[]>((acc, c) => {
      if (c.name?.toLowerCase().includes(q)) {
        acc.push(c);
        return acc;
      }
      const matched = subsOf(c).filter(sub => sub.name?.toLowerCase().includes(q));
      if (matched.length) {
        // Keep the matched child records so tiles still navigate by slug
        // (falling back to names only drops the slug and finds no products).
        const ids = new Set(matched.map(m => m.id));
        const children = c.children?.filter(ch => ids.has(ch._id));
        acc.push(
          (children?.length
            ? { ...c, children }
            : { ...c, children: undefined, subs: matched.map(m => m.name) }) as ApiCategory,
        );
      }
      return acc;
    }, []);
  }, [categories, query, subsOf]);

  const closeSearch = () => {
    setSearchOpen(false);
    setQuery('');
  };

  return (
    <ScreenContainer>
      <Header
        title="All Categories"
        hideBack
        right={
          <Pressable
            onPress={() => (searchOpen ? closeSearch() : setSearchOpen(true))}
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel={searchOpen ? 'Close search' : 'Search categories'}
            testID="categories-search-toggle"
          >
            <Icon name={searchOpen ? 'x' : 'search'} size={20} color={colors.text} strokeWidth={2.2} />
          </Pressable>
        }
      />

      {searchOpen ? (
        <View style={styles.searchWrap}>
          <SearchBar
            testID="categories-search"
            placeholder="Search categories & products…"
            editable
            autoFocus
            focused
            value={query}
            onChangeText={setQuery}
            onSubmit={() => navigation.navigate('Search', { q: query.trim() || undefined })}
          />
        </View>
      ) : null}

      {loading ? (
        <ScrollView
          contentContainerStyle={[styles.scrollContent, { paddingBottom: navH }]}
          showsVerticalScrollIndicator={false}
        >
          {Array.from({ length: 4 }).map((_, i) => (
            <View key={i} style={styles.skBlock}>
              <View style={styles.skHeader}>
                <Skeleton width={34} height={34} radius={10} />
                <Skeleton width="45%" height={16} radius={8} />
              </View>
              <View style={styles.skSubs}>
                {Array.from({ length: 4 }).map((__, j) => (
                  <View key={j} style={[styles.skSub, tileWidth]}>
                    <Skeleton width="100%" aspectRatio={1} radius={999} />
                    <Skeleton width="70%" height={10} radius={5} style={{ marginTop: 8, alignSelf: 'center' }} />
                  </View>
                ))}
              </View>
            </View>
          ))}
        </ScrollView>
      ) : error ? (
        <StateView
          kind="error"
          title="Couldn't load categories"
          message="Check your connection and try again."
          ctaLabel="Retry"
          onCta={load}
          icon="wifiOff"
        />
      ) : visibleCategories.length === 0 ? (
        query.trim() ? (
          <StateView
            kind="empty"
            title="No matches"
            message={`Nothing matched “${query.trim()}”. Try a different word.`}
            ctaLabel="Clear search"
            onCta={closeSearch}
            icon="search"
          />
        ) : (
          <StateView
            kind="empty"
            title="No categories yet"
            message="Your store is still being stocked. Check back soon."
            ctaLabel="Reload"
            onCta={load}
            icon="categories"
          />
        )
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={[styles.scrollContent, { paddingBottom: navH }]}
          showsVerticalScrollIndicator={false}
          testID="categories-list"
        >
          {visibleCategories.map(c => {
            const catId = c.slug || c._id;
            const subs = subsOf(c);
            return (
              <View key={c._id} style={styles.catBlock} testID={`category-${catId}`}>
                <View style={styles.catHeaderRow}>
                  <Pressable
                    style={styles.catHeaderLeft}
                    onPress={() => navigation.navigate('CategoryProducts', { categoryId: catId })}
                    accessibilityRole="button"
                    accessibilityLabel={c.name}
                    testID={`category-open-${catId}`}
                  >
                    <View style={styles.catIconWrap}>
                      {c.image ? (
                        <Image source={{ uri: c.image }} style={styles.catIcon} resizeMode="cover" />
                      ) : (
                        <View style={[styles.catIcon, { backgroundColor: '#FFFFFF' }]} />
                      )}
                    </View>
                    <Text style={styles.catName}>{c.name}</Text>
                  </Pressable>
                  <Pressable
                    onPress={() => navigation.navigate('CategoryProducts', { categoryId: catId })}
                    hitSlop={6}
                    testID={`category-see-all-${catId}`}
                    accessibilityLabel={`See all ${c.name}`}
                  >
                    <Text style={styles.seeAll}>See All ({subs.length || '+'}) ›</Text>
                  </Pressable>
                </View>

                {subs.length > 0 ? (
                  <View style={styles.subGrid}>
                    {subs.map(sub => (
                      <Pressable
                        key={sub.id}
                        style={[styles.subTile, tileWidth]}
                        testID={`subcategory-${sub.slug}`}
                        accessibilityLabel={sub.name}
                        onPress={() =>
                          navigation.navigate('CategoryProducts', {
                            categoryId: catId,
                            sub: sub.slug,
                          })
                        }
                      >
                        <View style={styles.subImageWrap}>
                          {sub.image ? (
                            <Image source={{ uri: sub.image }} style={styles.subImage} resizeMode="cover" />
                          ) : (
                            <View style={[styles.subImage, { backgroundColor: '#FFFFFF' }]} />
                          )}
                        </View>
                        <Text style={styles.subLabel} numberOfLines={2}>{sub.name}</Text>
                      </Pressable>
                    ))}
                  </View>
                ) : null}
              </View>
            );
          })}
        </ScrollView>
      )}
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  // Header now comes from the shared component; this only spaces the
  // search field that the header icon reveals.
  searchWrap: { paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 24, gap: 26 },
  skBlock: { marginBottom: 8 },
  skHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 14 },
  skSubs: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 16 },
  skSub: { width: '22%', minWidth: 0 },
  catBlock: {},
  catHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  catHeaderLeft: { flexDirection: 'row', alignItems: 'center', gap: 10, flex: 1, minWidth: 0 },
  catIconWrap: {
    width: 34, height: 34, borderRadius: radii.md + 2, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.borderLight, overflow: 'hidden', alignItems: 'center', justifyContent: 'center',
  },
  catIcon: { width: '100%', height: '100%' },
  catName: { fontFamily: fontFamily.bold, fontSize: 16.5, color: colors.text, flexShrink: 1 },
  seeAll: { fontFamily: fontFamily.bold, fontSize: 12.5, color: colors.primary },
  subGrid: { flexDirection: 'row', flexWrap: 'wrap', columnGap: 12, rowGap: 16 },
  // Fluid tile + aspect-ratio thumb: 4 columns hold from 320px up without the
  // image overflowing its cell.
  subTile: { width: '22%', minWidth: 0, alignItems: 'center', gap: 7 },
  subImageWrap: {
    width: '100%', maxWidth: 66, aspectRatio: 1, borderRadius: 999, backgroundColor: colors.white,
    borderWidth: 1, borderColor: colors.borderLight, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
  },
  subImage: { width: '100%', height: '100%' },
  subLabel: { fontFamily: fontFamily.semibold, fontSize: 10.5, color: colors.text, textAlign: 'center', lineHeight: 13 },
});
