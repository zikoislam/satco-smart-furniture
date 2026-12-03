import { NextRequest } from 'next/server';
import { GET as listPresetsHandler, POST as createPresetHandler, DELETE as deletePresetHandler } from '@/app/api/v1/ai-studio/presets/route';
import { signAccessToken } from '@/modules/auth/jwt.service';

describe('Popular & Custom 3D Room Designs API (/api/v1/ai-studio/presets)', () => {
  const designerToken = signAccessToken({
    sub: '11111111-1111-4111-8111-111111111111',
    role: 'DESIGNER',
    companyId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  }).accessToken;

  const customerToken = signAccessToken({
    sub: '22222222-2222-4222-8222-222222222222',
    role: 'CUSTOMER',
    companyId: 'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  }).accessToken;

  it('lists popular 3D room designs publicly', async () => {
    const req = new NextRequest('http://localhost:3000/api/v1/ai-studio/presets');
    const res = await listPresetsHandler(req, { params: Promise.resolve({}) } as any);
    const body = await res.json();

    expect(res.status).toBe(200);
    expect(body.success).toBe(true);
    expect(body.data.popularDesigns.length).toBeGreaterThanOrEqual(5);
    expect(body.data.designs.length).toBeGreaterThanOrEqual(5);
  });

  it('enforces RBAC on custom 3D design upload and merges uploaded design into public list', async () => {
    const unauthReq = new NextRequest('http://localhost:3000/api/v1/ai-studio/presets', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        nameEn: 'Unauth Wardrobe',
        nameAr: 'خزانة',
        promptText: '3m wardrobe',
      }),
    });
    const unauthRes = await createPresetHandler(unauthReq, { params: Promise.resolve({}) } as any);
    expect(unauthRes.status).toBe(401);

    const custReq = new NextRequest('http://localhost:3000/api/v1/ai-studio/presets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${customerToken}`,
      },
      body: JSON.stringify({
        nameEn: 'Cust Wardrobe',
        nameAr: 'خزانة',
        promptText: '3m wardrobe',
      }),
    });
    const custRes = await createPresetHandler(custReq, { params: Promise.resolve({}) } as any);
    expect(custRes.status).toBe(403);

    const createReq = new NextRequest('http://localhost:3000/api/v1/ai-studio/presets', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${designerToken}`,
      },
      body: JSON.stringify({
        nameEn: 'Jeddah Admin Custom Closet + Island',
        nameAr: 'تصميم خزانة جدة المخصص مع جزيرة',
        roomType: 'WALK_IN_CLOSET',
        interiorStyle: 'CONTEMPORARY_LUXURY',
        widthMm: 4200,
        heightMm: 2900,
        depthMm: 650,
        doorsCount: 6,
        drawersCount: 4,
        carcassColor: '#7c532e',
        shutterColor: '#8c6239',
        hasIsland: true,
        hasTvUnit: false,
        promptText: '4.2m custom Jeddah boutique closet 6 doors with island and bronze LED',
        basePriceSar: 13500,
      }),
    });
    const createRes = await createPresetHandler(createReq, { params: Promise.resolve({}) } as any);
    const createBody = await createRes.json();

    expect(createRes.status).toBe(201);
    expect(createBody.success).toBe(true);
    const createdId = createBody.data.design.id;

    // Public list now includes the uploaded admin custom design
    const listReq = new NextRequest('http://localhost:3000/api/v1/ai-studio/presets');
    const listRes = await listPresetsHandler(listReq, { params: Promise.resolve({}) } as any);
    const listBody = await listRes.json();
    expect(listBody.data.customDesigns.some((d: any) => d.id === createdId)).toBe(true);

    // Delete removes it cleanly
    const delReq = new NextRequest(
      `http://localhost:3000/api/v1/ai-studio/presets?id=${encodeURIComponent(createdId)}`,
      {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${designerToken}` },
      }
    );
    const delRes = await deletePresetHandler(delReq, { params: Promise.resolve({}) } as any);
    expect(delRes.status).toBe(200);
  });
});
