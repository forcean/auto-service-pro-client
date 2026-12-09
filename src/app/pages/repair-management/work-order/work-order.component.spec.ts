import { WorkOrderComponent } from './work-order.component';
import { RESPONSE } from '../../../shared/enum/response.enum';
import { ICreateWorkOrderRequest } from '../../../shared/interface/work-order.interface';
import { ICustomerVehicle } from '../../../shared/interface/table-vehicle.interface';

describe('WorkOrderComponent', () => {
  const createComponent = (overrides: {
    createWorkOrder?: jasmine.Spy;
    updateCustomerVehicleDetail?: jasmine.Spy;
  } = {}) => {
    const workOrderService = {
      createWorkOrder:
        overrides.createWorkOrder ??
        jasmine.createSpy().and.resolveTo({ resultCode: RESPONSE.CREATED }),
    };
    const vehicleManagementService = {
      updateCustomerVehicleDetail:
        overrides.updateCustomerVehicleDetail ??
        jasmine.createSpy().and.resolveTo({ resultCode: RESPONSE.SUCCESS }),
    };
    const modalCommonService = { open: jasmine.createSpy() };
    const component = new WorkOrderComponent(
      workOrderService as any,
      { detectChanges: jasmine.createSpy() } as any,
      {} as any,
      {} as any,
      {} as any,
      modalCommonService as any,
      vehicleManagementService as any,
      {} as any,
      {} as any,
      {} as any,
    );

    return { component, workOrderService, vehicleManagementService, modalCommonService };
  };

  const formData: ICreateWorkOrderRequest = {
    vehicleId: 'vehicle-1',
    mileage: 45678,
    complaints: [{ title: 'เสียงดัง' }],
  };

  const vehicle = {
    _id: 'vehicle-1',
    licensePlate: '1กข1234',
    province: 'BKK',
  } as ICustomerVehicle;

  it('updates the selected vehicle mileage after the work order is created', async () => {
    const { component, vehicleManagementService } = createComponent();
    component.customerVehicles = [vehicle];
    spyOn(component, 'fetchWorkOrders').and.resolveTo();

    await component.handleCreateWorkOrder(formData);

    expect(vehicleManagementService.updateCustomerVehicleDetail).toHaveBeenCalledWith(
      { mileage: '45678' },
      '1กข1234',
      'BKK',
    );
    expect(component.fetchWorkOrders).toHaveBeenCalled();
  });

  it('does not update the vehicle when no mileage was supplied', async () => {
    const { component, vehicleManagementService } = createComponent();
    component.customerVehicles = [vehicle];
    spyOn(component, 'fetchWorkOrders').and.resolveTo();

    await component.handleCreateWorkOrder({ ...formData, mileage: null as any });

    expect(vehicleManagementService.updateCustomerVehicleDetail).not.toHaveBeenCalled();
  });
});
