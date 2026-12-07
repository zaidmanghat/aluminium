import React, { useState } from 'react';
import {
  Box,
  Button,
  Card,
  CardContent,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Grid2 as Grid,
  MenuItem,
  Stack,
  Tab,
  Tabs,
  TextField,
  Typography,
} from '@mui/material';
import { Plus, SlidersHorizontal, Package, AlertTriangle, Layers } from 'lucide-react';
import { useDispatch } from 'react-redux';
import PageHeader from '../../components/common/PageHeader';
import KpiCard from '../../components/common/KpiCard';
import DataTable from '../../components/common/DataTable';
import StatusBadge from '../../components/common/StatusBadge';
import {
  useGetMaterialCategoriesQuery,
  useCreateMaterialCategoryMutation,
  useGetMaterialsQuery,
  useCreateMaterialMutation,
  useGetStockMovementsQuery,
  useGetStockAdjustmentsQuery,
  useCreateStockAdjustmentMutation,
  useGetStockValuationQuery,
} from './inventoryApi';
import { formatDate, formatNumber, formatPKR, todayISO, extractApiError } from '../../utils/formatters';
import { showToast } from '../ui/uiSlice';

const EMPTY_MAT = {
  name: '', category: '', sku: '', unit: 'Length', specification: '', size: '',
  colour_finish: '', thickness: '', glass_type: '', default_purchase_price: '0.00',
  selling_price: '0.00', minimum_stock: '5', description: '', status: 'ACTIVE',
};

export default function InventoryPage() {
  const dispatch = useDispatch();
  const [tab, setTab] = useState(0);
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [openMat, setOpenMat] = useState(false);
  const [openCat, setOpenCat] = useState(false);
  const [openAdj, setOpenAdj] = useState(false);

  const [matForm, setMatForm] = useState(EMPTY_MAT);
  const [catForm, setCatForm] = useState({ name: '', category_type: 'ALUMINIUM', description: '' });
  const [adjForm, setAdjForm] = useState({
    material: '', adjustment_date: todayISO(), adjustment_type: 'OPENING_STOCK', quantity_change: '', unit_cost: '0.00', reason: '',
  });

  const { data: catsData } = useGetMaterialCategoriesQuery({ page_size: 100 });
  const { data: matsData, isLoading } = useGetMaterialsQuery({
    search: search || undefined,
    category: catFilter || undefined,
    page_size: 100,
  });
  const { data: movementsData, isLoading: loadingMov } = useGetStockMovementsQuery({ page_size: 100 });
  const { data: adjData, isLoading: loadingAdj } = useGetStockAdjustmentsQuery({ page_size: 50 });
  const { data: valuation } = useGetStockValuationQuery();

  const [createCategory] = useCreateMaterialCategoryMutation();
  const [createMaterial, { isLoading: creatingMat }] = useCreateMaterialMutation();
  const [createAdjustment, { isLoading: savingAdj }] = useCreateStockAdjustmentMutation();

  const categories = catsData?.results || [];
  const materials = matsData?.results || [];

  const handleSaveMaterial = async (e) => {
    e.preventDefault();
    try {
      await createMaterial(matForm).unwrap();
      dispatch(showToast({ message: 'Material created successfully.' }));
      setOpenMat(false);
      setMatForm(EMPTY_MAT);
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleSaveCategory = async (e) => {
    e.preventDefault();
    try {
      await createCategory(catForm).unwrap();
      dispatch(showToast({ message: 'Material category added.' }));
      setOpenCat(false);
      setCatForm({ name: '', category_type: 'ALUMINIUM', description: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  const handleSaveAdjustment = async (e) => {
    e.preventDefault();
    try {
      await createAdjustment(adjForm).unwrap();
      dispatch(showToast({ message: 'Stock adjustment recorded.' }));
      setOpenAdj(false);
      setAdjForm({ material: '', adjustment_date: todayISO(), adjustment_type: 'OPENING_STOCK', quantity_change: '', unit_cost: '0.00', reason: '' });
    } catch (err) {
      dispatch(showToast({ message: extractApiError(err), severity: 'error' }));
    }
  };

  return (
    <Box>
      <PageHeader
        title="Raw Material & Inventory"
        subtitle="Track aluminium sections, glass sheets, hardware stock levels, movements, and valuation."
        breadcrumbs={[{ label: 'Inventory' }]}
        action={{ label: 'Add Material', icon: <Plus size={16} />, onClick: () => setOpenMat(true) }}
        secondaryActions={
          <Stack direction="row" spacing={1}>
            <Button variant="outlined" startIcon={<Layers size={15} />} onClick={() => setOpenCat(true)}>Add Category</Button>
            <Button variant="outlined" startIcon={<SlidersHorizontal size={15} />} onClick={() => setOpenAdj(true)}>Stock Adjustment</Button>
          </Stack>
        }
      />

      <Grid container spacing={2.5} sx={{ mb: 3 }}>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Total Stock Value" value={formatPKR(valuation?.total_stock_value)} icon={<Package size={20} />} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Active Materials" value={valuation?.total_items ?? materials.length} icon={<Layers size={20} />} /></Grid>
        <Grid size={{ xs: 12, sm: 4 }}><KpiCard title="Low Stock Alerts" value={valuation?.low_stock_count ?? 0} accentColor="#B45309" icon={<AlertTriangle size={20} />} /></Grid>
      </Grid>

      <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2.5, borderBottom: '1px solid #E4EAF0' }}>
        <Tab label="Stock Overview & Materials" />
        <Tab label="Stock Movements" />
        <Tab label="Adjustments" />
        <Tab label="Categories" />
      </Tabs>

      {tab === 0 && (
        <>
          <Card sx={{ mb: 2.5 }}>
            <CardContent sx={{ display: 'flex', flexWrap: 'wrap', gap: 2 }}>
              <TextField placeholder="Search material name, SKU, colour, size..." value={search} onChange={(e) => setSearch(e.target.value)} sx={{ minWidth: 280, flex: 1 }} />
              <TextField select label="Category" value={catFilter} onChange={(e) => setCatFilter(e.target.value)} sx={{ minWidth: 200 }}>
                <MenuItem value="">All Categories</MenuItem>
                {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
              </TextField>
            </CardContent>
          </Card>

          <DataTable
            loading={isLoading}
            rows={materials}
            columns={[
              {
                id: 'name',
                label: 'Material',
                render: (r) => (
                  <Box>
                    <Typography fontWeight={600}>{r.name}</Typography>
                    <Typography variant="caption" color="text.secondary">
                      {[r.sku, r.colour_finish, r.thickness, r.size].filter(Boolean).join(' • ')}
                    </Typography>
                  </Box>
                ),
              },
              { id: 'category_name', label: 'Category' },
              { id: 'current_stock', label: 'Available', align: 'right', render: (r) => <Typography fontWeight={700}>{formatNumber(r.current_stock, 2)} {r.unit}</Typography> },
              { id: 'minimum_stock', label: 'Min Stock', align: 'right', render: (r) => `${formatNumber(r.minimum_stock, 2)} ${r.unit}` },
              { id: 'average_cost', label: 'Avg Cost', align: 'right', render: (r) => formatPKR(r.average_cost) },
              { id: 'stock_value', label: 'Stock Value', align: 'right', render: (r) => <Typography fontWeight={600}>{formatPKR(r.stock_value)}</Typography> },
              { id: 'stock_status', label: 'Status', render: (r) => <StatusBadge status={r.stock_status} /> },
            ]}
          />
        </>
      )}

      {tab === 1 && (
        <DataTable
          loading={loadingMov}
          rows={movementsData?.results || []}
          columns={[
            { id: 'movement_date', label: 'Date', render: (r) => formatDate(r.movement_date) },
            { id: 'material_name', label: 'Material', render: (r) => `${r.material_name} (${r.material_sku})` },
            { id: 'movement_type_display', label: 'Movement Type' },
            {
              id: 'quantity_change',
              label: 'Qty Change',
              align: 'right',
              render: (r) => (
                <Typography fontWeight={700} color={Number(r.quantity_change) >= 0 ? '#16794F' : '#C81E1E'}>
                  {Number(r.quantity_change) > 0 ? '+' : ''}{formatNumber(r.quantity_change, 2)} {r.material_unit}
                </Typography>
              ),
            },
            { id: 'balance_after', label: 'Balance After', align: 'right', render: (r) => `${formatNumber(r.balance_after, 2)} ${r.material_unit}` },
            { id: 'reference_number', label: 'Ref #' },
            { id: 'notes', label: 'Notes' },
          ]}
        />
      )}

      {tab === 2 && (
        <DataTable
          loading={loadingAdj}
          rows={adjData?.results || []}
          columns={[
            { id: 'adjustment_date', label: 'Date', render: (r) => formatDate(r.adjustment_date) },
            { id: 'material_name', label: 'Material' },
            { id: 'adjustment_type_display', label: 'Type' },
            { id: 'quantity_change', label: 'Qty Change', align: 'right', render: (r) => formatNumber(r.quantity_change, 2) },
            { id: 'reason', label: 'Reason' },
          ]}
        />
      )}

      {tab === 3 && (
        <DataTable
          rows={categories}
          columns={[
            { id: 'name', label: 'Category Name', render: (r) => <Typography fontWeight={600}>{r.name}</Typography> },
            { id: 'category_type_display', label: 'Group' },
            { id: 'material_count', label: 'Materials', align: 'right' },
            { id: 'description', label: 'Description' },
          ]}
        />
      )}

      {/* Add Material Dialog */}
      <Dialog open={openMat} onClose={() => setOpenMat(false)} maxWidth="md" fullWidth>
        <form onSubmit={handleSaveMaterial}>
          <DialogTitle>Add Raw Material</DialogTitle>
          <DialogContent>
            <Grid container spacing={2} sx={{ mt: 0.5 }}>
              <Grid size={{ xs: 12, sm: 6 }}><TextField label="Material Name" required fullWidth value={matForm.name} onChange={(e) => setMatForm({ ...matForm, name: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 3 }}><TextField label="SKU / Code" required fullWidth value={matForm.sku} onChange={(e) => setMatForm({ ...matForm, sku: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 3 }}>
                <TextField select label="Category" required fullWidth value={matForm.category} onChange={(e) => setMatForm({ ...matForm, category: e.target.value })}>
                  {categories.map((c) => <MenuItem key={c.id} value={c.id}>{c.name}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}>
                <TextField select label="Unit" fullWidth value={matForm.unit} onChange={(e) => setMatForm({ ...matForm, unit: e.target.value })}>
                  {['Length', 'Feet', 'KG', 'Sq Ft', 'Sheet', 'Piece', 'Tube', 'Box', 'Meter'].map((u) => <MenuItem key={u} value={u}>{u}</MenuItem>)}
                </TextField>
              </Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Size (e.g. 12 ft / 6x8 ft)" fullWidth value={matForm.size} onChange={(e) => setMatForm({ ...matForm, size: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Thickness (e.g. 1.2mm, 8mm)" fullWidth value={matForm.thickness} onChange={(e) => setMatForm({ ...matForm, thickness: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Colour / Finish" fullWidth value={matForm.colour_finish} onChange={(e) => setMatForm({ ...matForm, colour_finish: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Glass Type (Clear/Tempered/etc.)" fullWidth value={matForm.glass_type} onChange={(e) => setMatForm({ ...matForm, glass_type: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Specification" fullWidth value={matForm.specification} onChange={(e) => setMatForm({ ...matForm, specification: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Default Purchase Price (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={matForm.default_purchase_price} onChange={(e) => setMatForm({ ...matForm, default_purchase_price: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Selling Price (PKR)" type="number" inputProps={{ step: '0.01' }} fullWidth value={matForm.selling_price} onChange={(e) => setMatForm({ ...matForm, selling_price: e.target.value })} /></Grid>
              <Grid size={{ xs: 12, sm: 4 }}><TextField label="Minimum Stock Alert" type="number" inputProps={{ step: '0.01' }} fullWidth value={matForm.minimum_stock} onChange={(e) => setMatForm({ ...matForm, minimum_stock: e.target.value })} /></Grid>
            </Grid>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenMat(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={creatingMat}>Save Material</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Add Category Dialog */}
      <Dialog open={openCat} onClose={() => setOpenCat(false)} maxWidth="xs" fullWidth>
        <form onSubmit={handleSaveCategory}>
          <DialogTitle>Add Material Category</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField label="Category Name" required value={catForm.name} onChange={(e) => setCatForm({ ...catForm, name: e.target.value })} />
              <TextField select label="Group" value={catForm.category_type} onChange={(e) => setCatForm({ ...catForm, category_type: e.target.value })}>
                <MenuItem value="ALUMINIUM">Aluminium</MenuItem>
                <MenuItem value="GLASS">Glass</MenuItem>
                <MenuItem value="HARDWARE">Hardware / Accessories</MenuItem>
                <MenuItem value="OTHER">Other</MenuItem>
              </TextField>
              <TextField label="Description" multiline rows={2} value={catForm.description} onChange={(e) => setCatForm({ ...catForm, description: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenCat(false)}>Cancel</Button>
            <Button type="submit" variant="contained">Save Category</Button>
          </DialogActions>
        </form>
      </Dialog>

      {/* Stock Adjustment Dialog */}
      <Dialog open={openAdj} onClose={() => setOpenAdj(false)} maxWidth="sm" fullWidth>
        <form onSubmit={handleSaveAdjustment}>
          <DialogTitle>Record Stock Adjustment</DialogTitle>
          <DialogContent>
            <Stack spacing={2} sx={{ mt: 1 }}>
              <TextField select required label="Material" value={adjForm.material} onChange={(e) => setAdjForm({ ...adjForm, material: e.target.value })}>
                {materials.map((m) => <MenuItem key={m.id} value={m.id}>{m.name} (Avail: {m.current_stock} {m.unit})</MenuItem>)}
              </TextField>
              <TextField select label="Adjustment Type" value={adjForm.adjustment_type} onChange={(e) => setAdjForm({ ...adjForm, adjustment_type: e.target.value })}>
                <MenuItem value="OPENING_STOCK">Opening Stock (+)</MenuItem>
                <MenuItem value="PHYSICAL_COUNT">Physical Count Correction (+/-)</MenuItem>
                <MenuItem value="WASTAGE">Wastage (-)</MenuItem>
                <MenuItem value="DAMAGE">Damage (-)</MenuItem>
              </TextField>
              <TextField label="Date" type="date" InputLabelProps={{ shrink: true }} required value={adjForm.adjustment_date} onChange={(e) => setAdjForm({ ...adjForm, adjustment_date: e.target.value })} />
              <TextField label="Quantity Change (use negative for deduction)" type="number" inputProps={{ step: '0.001' }} required value={adjForm.quantity_change} onChange={(e) => setAdjForm({ ...adjForm, quantity_change: e.target.value })} />
              <TextField label="Unit Cost (PKR, for additions)" type="number" inputProps={{ step: '0.01' }} value={adjForm.unit_cost} onChange={(e) => setAdjForm({ ...adjForm, unit_cost: e.target.value })} />
              <TextField label="Reason (Mandatory)" required multiline rows={2} value={adjForm.reason} onChange={(e) => setAdjForm({ ...adjForm, reason: e.target.value })} />
            </Stack>
          </DialogContent>
          <DialogActions sx={{ px: 3, pb: 2 }}>
            <Button onClick={() => setOpenAdj(false)}>Cancel</Button>
            <Button type="submit" variant="contained" disabled={savingAdj}>Submit Adjustment</Button>
          </DialogActions>
        </form>
      </Dialog>
    </Box>
  );
}
