import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
  Alert,
  ActivityIndicator,
  RefreshControl,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';

export default function NotesScreen({ navigation }) {
  const [transactions, setTransactions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState(null);

  // Form
  const [type, setType] = useState('expense');
  const [amount, setAmount] = useState('');
  const [desc, setDesc] = useState('');
  const [category, setCategory] = useState('Makanan');

  // Summary
  const [income, setIncome] = useState(0);
  const [expense, setExpense] = useState(0);
  const [balance, setBalance] = useState(0);

  const categories = ['Makanan', 'Transportasi', 'Belanja', 'Tagihan', 'Hiburan', 'Lainnya'];

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('transactions')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;
      setTransactions(data || []);
      calcSummary(data || []);
    } catch (error) {
      Alert.alert('Error', error.message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const calcSummary = (data) => {
    let inc = 0,
      exp = 0;
    data.forEach((item) => {
      if (item.type === 'pemasukan') inc += Number(item.amount);
      else exp += Number(item.amount);
    });
    setIncome(inc);
    setExpense(exp);
    setBalance(inc - exp);
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleLogout = async () => {
    Alert.alert('Keluar', 'Yakin ingin keluar?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Keluar',
        style: 'destructive',
        onPress: async () => {
          await supabase.auth.signOut();
          navigation.replace('Login');
        },
      },
    ]);
  };

  const saveTransaction = async () => {
    if (!amount || Number(amount) <= 0) {
      Alert.alert('', 'Masukkan jumlah yang valid');
      return;
    }
    if (!desc.trim()) {
      Alert.alert('', 'Masukkan keterangan');
      return;
    }

    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      
      if (userError) {
        Alert.alert('Error', 'Gagal mendapatkan user: ' + userError.message);
        return;
      }

      if (!userData?.user?.id) {
        Alert.alert('Error', 'User tidak ditemukan. Silakan login ulang.');
        return;
      }

      const userId = userData.user.id;
      const today = new Date().toISOString().split('T')[0];

      // 🔥 FIX: Pake 'pemasukan' dan 'pengeluaran' biar match sama constraint di DB
      const payload = {
        user_id: userId,
        type: type === 'expense' ? 'pengeluaran' : 'pemasukan',
        amount: Number(amount),
        description: desc.trim(),
        category: category,
        date: today,
      };

      console.log('📝 Saving:', payload);

      if (editingId) {
        const { error } = await supabase
          .from('transactions')
          .update(payload)
          .eq('id', editingId);

        if (error) throw error;
        Alert.alert('Berhasil', 'Transaksi berhasil diupdate');
      } else {
        const { error } = await supabase
          .from('transactions')
          .insert([payload]);

        if (error) {
          console.log('❌ Insert Error:', error);
          throw error;
        }
        Alert.alert('Berhasil', 'Transaksi berhasil ditambahkan');
      }

      setModalVisible(false);
      resetForm();
      loadData();
    } catch (error) {
      console.log('❌ Save Error:', error);
      Alert.alert('Error', 'Gagal menyimpan: ' + error.message);
    }
  };

  const deleteTransaction = async (id) => {
    Alert.alert('Hapus', 'Yakin ingin menghapus?', [
      { text: 'Batal', style: 'cancel' },
      {
        text: 'Hapus',
        style: 'destructive',
        onPress: async () => {
          try {
            const { error } = await supabase
              .from('transactions')
              .delete()
              .eq('id', id);

            if (error) throw error;
            loadData();
          } catch (error) {
            Alert.alert('Error', error.message);
          }
        },
      },
    ]);
  };

  const resetForm = () => {
    setEditingId(null);
    setType('expense');
    setAmount('');
    setDesc('');
    setCategory('Makanan');
  };

  const formatIdr = (num) => {
    return 'Rp ' + Number(num).toLocaleString('id-ID');
  };

  const formatDate = (date) => {
    const d = new Date(date);
    return d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
  };

  const renderItem = ({ item }) => (
    <TouchableOpacity
      style={styles.listItem}
      onPress={() => {
        setEditingId(item.id);
        setType(item.type === 'pemasukan' ? 'income' : 'expense');
        setAmount(String(item.amount));
        setDesc(item.description);
        setCategory(item.category);
        setModalVisible(true);
      }}
    >
      <View style={styles.listLeft}>
        <View style={[styles.listIcon, item.type === 'pemasukan' ? styles.iconIncome : styles.iconExpense]}>
          <Text>{item.type === 'pemasukan' ? '📈' : '📉'}</Text>
        </View>
        <View>
          <Text style={styles.listTitle}>{item.description}</Text>
          <Text style={styles.listSub}>{item.category} • {formatDate(item.date)}</Text>
        </View>
      </View>
      <View style={styles.listRight}>
        <Text style={[styles.listAmount, item.type === 'pemasukan' ? styles.amountGreen : styles.amountRed]}>
          {item.type === 'pemasukan' ? '+' : '-'} {formatIdr(item.amount)}
        </Text>
        <TouchableOpacity onPress={() => deleteTransaction(item.id)} style={styles.listDelete}>
          <Text style={styles.listDeleteText}>✕</Text>
        </TouchableOpacity>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <StatusBar barStyle="light-content" backgroundColor="#2563EB" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>💰 KeuanganKu</Text>
        <TouchableOpacity onPress={handleLogout} style={styles.headerLogout}>
          <Text style={styles.headerLogoutText}>Keluar</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.balanceCard}>
        <Text style={styles.balanceLabel}>Total Saldo</Text>
        <Text style={styles.balanceValue}>{formatIdr(balance)}</Text>
        <View style={styles.balanceRow}>
          <View style={styles.balanceCol}>
            <Text style={styles.balanceColLabel}>Pemasukan</Text>
            <Text style={[styles.balanceColValue, styles.green]}>{formatIdr(income)}</Text>
          </View>
          <View style={styles.balanceDivider} />
          <View style={styles.balanceCol}>
            <Text style={styles.balanceColLabel}>Pengeluaran</Text>
            <Text style={[styles.balanceColValue, styles.red]}>{formatIdr(expense)}</Text>
          </View>
        </View>
      </View>

      {transactions.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyIcon}>💸</Text>
          <Text style={styles.emptyTitle}>Belum ada transaksi</Text>
          <Text style={styles.emptySub}>Tambahkan transaksi pertama kamu</Text>
        </View>
      ) : (
        <FlatList
          data={transactions}
          renderItem={renderItem}
          keyExtractor={(item) => item.id.toString()}
          contentContainerStyle={styles.listContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
        />
      )}

      <TouchableOpacity
        style={styles.fab}
        onPress={() => {
          resetForm();
          setModalVisible(true);
        }}
      >
        <Text style={styles.fabText}>+</Text>
      </TouchableOpacity>

      <Modal
        animationType="slide"
        transparent
        visible={modalVisible}
        onRequestClose={() => {
          setModalVisible(false);
          resetForm();
        }}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>{editingId ? 'Edit' : 'Tambah'} Transaksi</Text>
              <TouchableOpacity onPress={() => { setModalVisible(false); resetForm(); }}>
                <Text style={styles.modalClose}>✕</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.typeRow}>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'expense' && styles.typeExpenseActive]}
                onPress={() => setType('expense')}
              >
                <Text style={[styles.typeBtnText, type === 'expense' && styles.typeBtnActive]}>Pengeluaran</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.typeBtn, type === 'income' && styles.typeIncomeActive]}
                onPress={() => setType('income')}
              >
                <Text style={[styles.typeBtnText, type === 'income' && styles.typeBtnActive]}>Pemasukan</Text>
              </TouchableOpacity>
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.catScroll}>
              {categories.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.catBtn, category === cat && styles.catActive]}
                  onPress={() => setCategory(cat)}
                >
                  <Text style={[styles.catText, category === cat && styles.catTextActive]}>{cat}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>

            <TextInput
              style={styles.modalInput}
              placeholder="Jumlah (Rp)"
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />

            <TextInput
              style={[styles.modalInput, styles.modalTextArea]}
              placeholder="Keterangan"
              value={desc}
              onChangeText={setDesc}
              multiline
            />

            <View style={styles.modalBtnRow}>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnCancel]}
                onPress={() => { setModalVisible(false); resetForm(); }}
              >
                <Text style={styles.modalBtnCancelText}>Batal</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modalBtn, styles.modalBtnSave]}
                onPress={saveTransaction}
              >
                <Text style={styles.modalBtnSaveText}>Simpan</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F5F7FA' },
  centered: { flex: 1, justifyContent: 'center', alignItems: 'center' },

  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 8,
    paddingBottom: 14,
    backgroundColor: '#2563EB',
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  headerLogout: { paddingHorizontal: 12, paddingVertical: 6, backgroundColor: 'rgba(255,255,255,0.15)', borderRadius: 6 },
  headerLogoutText: { color: '#FFFFFF', fontSize: 13, fontWeight: '500' },

  balanceCard: {
    backgroundColor: '#FFFFFF',
    marginHorizontal: 16,
    marginTop: 16,
    padding: 18,
    borderRadius: 14,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 3,
  },
  balanceLabel: { fontSize: 13, color: '#888888' },
  balanceValue: { fontSize: 28, fontWeight: '800', color: '#1A1A1A', marginTop: 2, marginBottom: 12 },
  balanceRow: { flexDirection: 'row', paddingTop: 12, borderTopWidth: 1, borderTopColor: '#F0F0F0' },
  balanceCol: { flex: 1 },
  balanceDivider: { width: 1, backgroundColor: '#F0F0F0' },
  balanceColLabel: { fontSize: 12, color: '#888888' },
  balanceColValue: { fontSize: 15, fontWeight: '700', marginTop: 2 },
  green: { color: '#22C55E' },
  red: { color: '#EF4444' },

  listContainer: { padding: 16, paddingBottom: 100 },
  listItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    padding: 14,
    borderRadius: 12,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.03,
    shadowRadius: 4,
    elevation: 2,
  },
  listLeft: { flexDirection: 'row', alignItems: 'center', flex: 1 },
  listIcon: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  iconIncome: { backgroundColor: '#DCFCE7' },
  iconExpense: { backgroundColor: '#FEE2E2' },
  listTitle: { fontSize: 14, fontWeight: '600', color: '#1A1A1A' },
  listSub: { fontSize: 12, color: '#888888', marginTop: 2 },
  listRight: { flexDirection: 'row', alignItems: 'center' },
  listAmount: { fontSize: 13, fontWeight: '700', marginRight: 10 },
  amountGreen: { color: '#22C55E' },
  amountRed: { color: '#EF4444' },
  listDelete: { padding: 4 },
  listDeleteText: { fontSize: 14, color: '#CCCCCC' },

  empty: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  emptyIcon: { fontSize: 48, marginBottom: 12 },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: '#1A1A1A' },
  emptySub: { fontSize: 14, color: '#888888', marginTop: 4 },

  fab: {
    position: 'absolute',
    bottom: 24,
    right: 16,
    width: 54,
    height: 54,
    backgroundColor: '#2563EB',
    borderRadius: 27,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  fabText: { fontSize: 28, color: '#FFFFFF', fontWeight: '300', marginTop: -2 },

  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'flex-end' },
  modalContent: {
    backgroundColor: '#FFFFFF',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: 20,
    paddingBottom: 28,
  },
  modalHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1A1A1A' },
  modalClose: { fontSize: 18, color: '#999999' },

  typeRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  typeBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#E5E5E5',
  },
  typeExpenseActive: { backgroundColor: '#FEF2F2', borderColor: '#EF4444' },
  typeIncomeActive: { backgroundColor: '#F0FDF4', borderColor: '#22C55E' },
  typeBtnText: { fontSize: 14, fontWeight: '500', color: '#888888' },
  typeBtnActive: { color: '#1A1A1A' },

  catScroll: { marginBottom: 12 },
  catBtn: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 16, borderWidth: 1, borderColor: '#E5E5E5', marginRight: 8 },
  catActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  catText: { fontSize: 13, color: '#888888' },
  catTextActive: { color: '#FFFFFF' },

  modalInput: {
    borderWidth: 1,
    borderColor: '#E5E5E5',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    marginBottom: 12,
    backgroundColor: '#FAFAFA',
  },
  modalTextArea: { minHeight: 70, textAlignVertical: 'top' },

  modalBtnRow: { flexDirection: 'row', gap: 12, marginTop: 6 },
  modalBtn: { flex: 1, paddingVertical: 14, borderRadius: 10, alignItems: 'center' },
  modalBtnCancel: { backgroundColor: '#F5F5F5' },
  modalBtnSave: { backgroundColor: '#2563EB' },
  modalBtnCancelText: { color: '#666666', fontSize: 15, fontWeight: '600' },
  modalBtnSaveText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
});