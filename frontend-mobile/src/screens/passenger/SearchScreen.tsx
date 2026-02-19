import React, { useState, useMemo } from 'react';
import {
  StyleSheet,
  View,
  TouchableOpacity,
  Modal,
  FlatList,
  TextInput,
  Dimensions,
  Animated,
  Platform,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQuery } from '@tanstack/react-query';
import { Search, MapPin, Calendar, Users, X, ArrowLeft, ChevronRight, SlidersHorizontal, Plus, Minus } from 'lucide-react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { format } from 'date-fns';
import { fr } from 'date-fns/locale';
import { colors, spacing, radius, typography, shadows } from '../../constants/theme';
import { Typography } from '../../components/common/Typography';
import { Button } from '../../components/common/Button';
import { Container } from '../../components/common/Container';
import { LoadingState } from '../../components/common/States';
import { wilayasApi } from '../../services/api';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');

const SearchScreen = () => {
  const navigation = useNavigation<any>();

  const [from, setFrom] = useState<any>(null);
  const [to, setTo] = useState<any>(null);
  const [date, setDate] = useState(new Date());
  const [seats, setSeats] = useState(1);

  const [modalVisible, setModalVisible] = useState(false);
  const [selectionType, setSelectionType] = useState<'from' | 'to'>('from');
  const [searchQuery, setSearchQuery] = useState('');

  const [showDatePicker, setShowDatePicker] = useState(false);
  const [seatsModalVisible, setSeatsModalVisible] = useState(false);

  const { data: wilayasData, isLoading } = useQuery({
    queryKey: ['wilayas'],
    queryFn: async () => {
      const res = await wilayasApi.getAll();
      return res.data.data;
    },
  });

  const filteredWilayas = useMemo(() => {
    if (!wilayasData) return [];
    return wilayasData.filter((w: any) =>
      w.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      w.name_ar?.includes(searchQuery)
    );
  }, [wilayasData, searchQuery]);

  const selectWilaya = (wilaya: any) => {
    if (selectionType === 'from') setFrom(wilaya);
    else setTo(wilaya);
    setModalVisible(false);
    setSearchQuery('');
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDate(selectedDate);
    }
  };

  const isWeb = Platform.OS === 'web';

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backBtn}>
          <ArrowLeft size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <Typography variant="sectionTitle">Rechercher</Typography>
        <TouchableOpacity style={styles.filterBtn}>
          <SlidersHorizontal size={20} color={colors.textPrimary} />
        </TouchableOpacity>
      </View>

      <Container scrollable padding="lg" backgroundColor={colors.backgroundLight}>
        <View style={styles.searchInputs}>
          {/* From Input */}
          <TouchableOpacity
            style={styles.inputCard}
            onPress={() => { setSelectionType('from'); setModalVisible(true); }}
          >
            <View style={[styles.iconContainer, { backgroundColor: '#F0FDF4' }]}>
              <MapPin size={22} color={colors.primary} />
            </View>
            <View style={styles.inputContent}>
              <Typography variant="caption" color={colors.textSecondary}>Départ</Typography>
              <Typography variant="bodyMedium">
                {from ? from.name : 'Voulez-vous partir de...'}
              </Typography>
            </View>
          </TouchableOpacity>

          <View style={styles.verticalDivider}>
            <View style={styles.dot} />
            <View style={styles.dashedLine} />
            <View style={[styles.dot, { backgroundColor: colors.danger }]} />
          </View>

          {/* To Input */}
          <TouchableOpacity
            style={styles.inputCard}
            onPress={() => { setSelectionType('to'); setModalVisible(true); }}
          >
            <View style={[styles.iconContainer, { backgroundColor: '#FEF2F2' }]}>
              <MapPin size={22} color={colors.danger} />
            </View>
            <View style={styles.inputContent}>
              <Typography variant="caption" color={colors.textSecondary}>Destination</Typography>
              <Typography variant="bodyMedium">
                {to ? to.name : 'Où voulez-vous aller ?'}
              </Typography>
            </View>
          </TouchableOpacity>
        </View>

        <View style={styles.row}>
          <TouchableOpacity style={styles.halfCard} onPress={() => setShowDatePicker(true)}>
            <Calendar size={20} color={colors.primary} />
            <View style={styles.halfContent}>
              <Typography variant="caption" color={colors.textSecondary}>Date</Typography>
              <Typography variant="bodyMedium">
                {format(date, 'd MMM yyyy', { locale: fr })}
              </Typography>
            </View>
          </TouchableOpacity>
          <View style={{ width: spacing.md }} />
          <TouchableOpacity style={styles.halfCard} onPress={() => setSeatsModalVisible(true)}>
            <Users size={20} color={colors.primary} />
            <View style={styles.halfContent}>
              <Typography variant="caption" color={colors.textSecondary}>Places</Typography>
              <Typography variant="bodyMedium">{seats} passager(s)</Typography>
            </View>
          </TouchableOpacity>
        </View>

        {showDatePicker && !isWeb && (
          <DateTimePicker
            value={date}
            mode="date"
            display="default"
            onChange={onDateChange}
            minimumDate={new Date()}
          />
        )}

        {showDatePicker && isWeb && (
          <Modal visible={showDatePicker} transparent animationType="fade">
            <View style={styles.modalOverlay}>
              <View style={styles.seatsModal}>
                <Typography variant="cardTitle" style={{ marginBottom: spacing.lg }}>Sélectionner une date</Typography>
                <Typography variant="body" color={colors.textSecondary} style={{ marginBottom: spacing.xl }}>
                  Le sélecteur de date natif n'est pas disponible sur le Web. La date est fixée à aujourd'hui par défaut.
                </Typography>
                <Button title="Ok" onPress={() => setShowDatePicker(false)} />
              </View>
            </View>
          </Modal>
        )}

        <View style={styles.recentSection}>
          <Typography variant="bodyMedium" style={styles.sectionTitle}>Recherches récentes</Typography>
          <TouchableOpacity style={styles.recentItem}>
            <Search size={18} color={colors.textMuted} />
            <Typography variant="body" style={styles.recentText}>Alger → Oran</Typography>
            <ChevronRight size={18} color={colors.textMuted} />
          </TouchableOpacity>
          <TouchableOpacity style={styles.recentItem}>
            <Search size={18} color={colors.textMuted} />
            <Typography variant="body" style={styles.recentText}>Constantine → Alger</Typography>
            <ChevronRight size={18} color={colors.textMuted} />
          </TouchableOpacity>
        </View>
      </Container>

      {/* Sticky Bottom Button */}
      <View style={styles.stickyBottom}>
        <Button
          title="Rechercher des trajets"
          onPress={() => navigation.navigate('SearchResults', {
            from,
            to,
            date: date.toISOString(),
            seats
          })}
          variant="primary"
          style={styles.submitBtn}
        />
      </View>

      {/* Wilaya Selector Modal */}
      <Modal visible={modalVisible} animationType="slide">
        <View style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Typography variant="sectionTitle">
              {selectionType === 'from' ? 'Lieu de départ' : 'Destination'}
            </Typography>
            <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
              <X size={24} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>

          <View style={styles.modalSearch}>
            <Search size={20} color={colors.textMuted} />
            <TextInput
              style={styles.modalInput}
              placeholder="Chercher une wilaya..."
              value={searchQuery}
              onChangeText={setSearchQuery}
              autoFocus
            />
          </View>

          {isLoading ? (
            <LoadingState />
          ) : (
            <FlatList
              data={filteredWilayas}
              keyExtractor={(item, index) => (item?.id || item?.code || index).toString()}
              contentContainerStyle={styles.wilayaList}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.wilayaItem} onPress={() => selectWilaya(item)}>
                  <View style={styles.wilayaIcon}>
                    <Typography variant="bodyMedium" color={colors.primary}>{item.code}</Typography>
                  </View>
                  <View style={styles.wilayaNames}>
                    <Typography variant="bodyMedium">{item.name}</Typography>
                    <Typography variant="caption" color={colors.textMuted}>{item.name_ar}</Typography>
                  </View>
                  <ChevronRight size={20} color={colors.border} />
                </TouchableOpacity>
              )}
            />
          )}
        </View>
      </Modal>

      {/* Seats Selector Modal */}
      <Modal visible={seatsModalVisible} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.seatsModal}>
            <View style={styles.seatsHeader}>
              <Typography variant="cardTitle">Nombre de places</Typography>
              <TouchableOpacity onPress={() => setSeatsModalVisible(false)}>
                <X size={20} color={colors.textMuted} />
              </TouchableOpacity>
            </View>

            <View style={styles.seatsCounter}>
              <TouchableOpacity
                style={[styles.counterBtn, seats <= 1 && styles.counterBtnDisabled]}
                onPress={() => setSeats(Math.max(1, seats - 1))}
                disabled={seats <= 1}
              >
                <Minus size={24} color={seats <= 1 ? colors.border : colors.primary} />
              </TouchableOpacity>

              <View style={styles.seatsDisplay}>
                <Typography variant="hero" color={colors.primary}>{seats}</Typography>
                <Typography variant="caption" color={colors.textSecondary}>passager(s)</Typography>
              </View>

              <TouchableOpacity
                style={[styles.counterBtn, seats >= 8 && styles.counterBtnDisabled]}
                onPress={() => setSeats(Math.min(8, seats + 1))}
                disabled={seats >= 8}
              >
                <Plus size={24} color={seats >= 8 ? colors.border : colors.primary} />
              </TouchableOpacity>
            </View>

            <Button
              title="Confirmer"
              onPress={() => setSeatsModalVisible(false)}
              style={{ marginTop: spacing.xl }}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.backgroundCard,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.xxxl,
    paddingBottom: spacing.md,
    backgroundColor: colors.backgroundCard,
  },
  backBtn: {
    padding: spacing.xs,
  },
  filterBtn: {
    padding: spacing.xs,
  },
  searchInputs: {
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    padding: spacing.lg,
    ...shadows.md,
    marginTop: spacing.md,
  },
  inputCard: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: radius.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputContent: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  verticalDivider: {
    height: 40,
    marginLeft: 21,
    alignItems: 'center',
    marginVertical: 4,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: colors.primary,
  },
  dashedLine: {
    flex: 1,
    width: 1,
    borderWidth: 1,
    borderColor: colors.border,
    borderStyle: 'dashed',
    marginVertical: 4,
  },
  row: {
    flexDirection: 'row',
    marginTop: spacing.lg,
  },
  halfCard: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xl,
    padding: spacing.lg,
    ...shadows.sm,
  },
  halfContent: {
    marginLeft: spacing.md,
  },
  recentSection: {
    marginTop: spacing.xxl,
  },
  sectionTitle: {
    marginBottom: spacing.md,
  },
  recentItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  recentText: {
    flex: 1,
    marginLeft: spacing.md,
  },
  stickyBottom: {
    padding: spacing.xl,
    backgroundColor: colors.backgroundCard,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  submitBtn: {
    width: '100%',
  },
  modalContainer: {
    flex: 1,
    backgroundColor: colors.backgroundCard,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: spacing.xl,
    paddingTop: spacing.xxl,
    paddingBottom: spacing.lg,
  },
  closeBtn: {
    padding: spacing.xs,
  },
  modalSearch: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    marginHorizontal: spacing.xl,
    paddingHorizontal: spacing.lg,
    height: 50,
    borderRadius: radius.lg,
    marginBottom: spacing.lg,
  },
  modalInput: {
    flex: 1,
    marginLeft: spacing.md,
    fontSize: 16,
    color: colors.textPrimary,
  },
  wilayaList: {
    paddingHorizontal: spacing.xl,
  },
  wilayaItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
  },
  wilayaIcon: {
    width: 40,
    height: 40,
    borderRadius: radius.full,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  wilayaNames: {
    flex: 1,
    marginLeft: spacing.lg,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.xl,
  },
  seatsModal: {
    width: '100%',
    backgroundColor: colors.backgroundCard,
    borderRadius: radius.xxl,
    padding: spacing.xl,
    ...shadows.lg,
  },
  seatsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.xxl,
  },
  seatsCounter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    marginVertical: spacing.lg,
  },
  counterBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: '#F0FDF4',
    justifyContent: 'center',
    alignItems: 'center',
  },
  counterBtnDisabled: {
    backgroundColor: '#F1F5F9',
  },
  seatsDisplay: {
    alignItems: 'center',
  },
});

export default SearchScreen;
