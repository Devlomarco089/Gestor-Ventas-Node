from rest_framework import serializers

from .models import Categoria, LineaOrdenCompra, MovimientoStock, OrdenCompra, Producto, Proveedor, RecepcionMercaderia


class CategoriaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Categoria
        fields = ['id', 'nombre', 'descripcion']


class ProveedorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Proveedor
        fields = ['id', 'nombre', 'cuit', 'email', 'telefono', 'activo']


class ProductoSerializer(serializers.ModelSerializer):
    categoria_nombre = serializers.CharField(source='categoria.nombre', read_only=True)

    class Meta:
        model = Producto
        fields = [
            'id', 'id_externo', 'nombre', 'categoria', 'categoria_nombre',
            'precio_centavos', 'costo_centavos', 'stock', 'stock_minimo', 'activo', 'actualizado_en',
        ]
        read_only_fields = ['stock', 'actualizado_en']


class LineaOrdenCompraSerializer(serializers.ModelSerializer):
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)

    class Meta:
        model = LineaOrdenCompra
        fields = ['id', 'producto', 'producto_nombre', 'cantidad', 'costo_unitario_centavos']


class OrdenCompraSerializer(serializers.ModelSerializer):
    lineas = LineaOrdenCompraSerializer(many=True)
    proveedor_nombre = serializers.CharField(source='proveedor.nombre', read_only=True)

    class Meta:
        model = OrdenCompra
        fields = ['id', 'proveedor', 'proveedor_nombre', 'estado', 'creada_en', 'creada_por', 'observaciones', 'lineas']
        read_only_fields = ['estado', 'creada_en', 'creada_por']

    def create(self, validated_data):
        lineas = validated_data.pop('lineas', [])
        orden = OrdenCompra.objects.create(**validated_data)
        for linea in lineas:
            LineaOrdenCompra.objects.create(orden=orden, **linea)
        return orden


class RecepcionMercaderiaSerializer(serializers.ModelSerializer):
    class Meta:
        model = RecepcionMercaderia
        fields = ['id', 'orden', 'recibida_en', 'recibida_por', 'notas']
        read_only_fields = ['recibida_en', 'recibida_por']


class MovimientoStockSerializer(serializers.ModelSerializer):
    producto_id_externo = serializers.CharField(source='producto.id_externo', read_only=True)
    producto_nombre = serializers.CharField(source='producto.nombre', read_only=True)

    class Meta:
        model = MovimientoStock
        fields = ['id', 'producto', 'producto_id_externo', 'producto_nombre', 'tipo', 'cantidad', 'stock_resultante', 'referencia', 'creado_en', 'creado_por', 'detalle']
