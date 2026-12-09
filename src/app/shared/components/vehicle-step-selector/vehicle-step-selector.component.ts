import { Component, EventEmitter, model, OnInit, Output } from '@angular/core';
import { CatalogService } from '../../services/catalog.service';
import { RESPONSE } from '../../enum/response.enum';
import {
  IBrandVehicle,
  IModelVehicle,
  IQueryCatalogVehicles,
  IVehicle,
} from '../../interface/catalog.interface';

@Component({
  selector: 'app-vehicle-step-selector',
  standalone: false,
  templateUrl: './vehicle-step-selector.component.html',
  styleUrl: './vehicle-step-selector.component.scss',
})
export class VehicleStepSelectorComponent {
  @Output() selected = new EventEmitter<IVehicle>();

  brands: IBrandVehicle[] = [];
  models: IModelVehicle[] = [];
  vehicles: IVehicle[] = [];

  brandCode = '';
  modelCode = '';
  generation = '';
  private selectedModelKey = '';

  loadingModels = false;
  loadingVehicles = false;

  constructor(private catalogService: CatalogService) {
    this.loadBrands();
  }

  async loadBrands() {
    try {
      const params: IQueryCatalogVehicles = {
        isActive: true,
      };
      const response = await this.catalogService.getBrandsVehicles(params);
      if (response.resultCode == RESPONSE.SUCCESS) {
        this.brands = response.resultData.vehicleBrands || [];
      }
    } catch (error) {
      console.error('Error loading brands:', error);
    }
  }

  async selectBrand(code: any) {
    if (this.brandCode === code) {
      return;
    }

    this.brandCode = code;
    this.modelCode = '';
    this.generation = '';
    this.selectedModelKey = '';
    this.models = [];
    this.vehicles = [];
    this.loadingModels = true;

    try {
      const params: IQueryCatalogVehicles = {
        brandCode: code,
      };

      const response = await this.catalogService.getModelsVehicles(params);

      if (response.resultCode === RESPONSE.SUCCESS) {
        this.models = response.resultData.vehicleModels ?? [];
      }
    } finally {
      this.loadingModels = false;
    }
  }

  modelSelectionValue(model: IModelVehicle): string {
    return JSON.stringify([model.modelCode, model.generation]);
  }

  async selectModel(selection: unknown) {
    if (typeof selection !== 'string') {
      return;
    }

    const selectedModel = this.models.find(
      (model) => this.modelSelectionValue(model) === selection,
    );
    if (!selectedModel) {
      return;
    }
    const selectedModelKey = this.modelSelectionValue(selectedModel);
    if (this.selectedModelKey === selectedModelKey) {
      return;
    }
    this.selectedModelKey = selectedModelKey;
    this.modelCode = selectedModel.modelCode;
    this.generation = selectedModel.generation;
    this.vehicles = [];
    this.loadingVehicles = true;
    try {
      const response = await this.catalogService.getVehicles({
        brandCode: this.brandCode,
        modelCode: this.modelCode,
        generation: this.generation,
      });

      if (response.resultCode === RESPONSE.SUCCESS) {
        this.vehicles = response.resultData.vehicles ?? [];
        console.log(this.vehicles);
        
      }
    } finally {
      this.loadingVehicles = false;
    }
  }

  selectVehicle(v: any) {
    this.selected.emit({
      _id: v._id,
      brand: v.brand,
      brandCode: v.brandCode,
      model: v.model,
      modelCode: v.modelCode,
      generation: v.generation,
      platform: v.platform,
      isActive: v.isActive,
      yearFrom: v.yearFrom,
      yearTo: v.yearTo,
      selectedEngines: [],
      engines: [...(v.engines ?? [])],
      isNew: true,
      remark: '',
    });
  }
}
